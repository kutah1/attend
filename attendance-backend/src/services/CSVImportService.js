const csv = require('csv-parser');
const fs = require('fs');
const { pipeline } = require('stream/promises');
const path = require('path');
const debug = require('debug')('attendance:csv-import');

class CSVImportError extends Error {
    constructor(message, details = {}) {
        super(message);
        this.name = 'CSVImportError';
        this.details = details;
    }
}

/**
 * CSV validation and import service.
 * Handles roster CSV parsing with robust error handling and validation using modern stream pipelines.
 */
class CSVImportService {
    constructor(localDb, cryptoHelpers, config = {}) {
        this.localDb = localDb;
        this.cryptoHelpers = cryptoHelpers;
        this.config = {
            maxFileSize: 10 * 1024 * 1024, // 10MB
            requiredColumns: ['local_id', 'full_name', 'class_name'],
            optionalColumns: ['status', 'effective_from', 'effective_to'],
            ...config,
        };
    }

    /**
     * Validate CSV file properties before processing.
     */
    async validateFile(filePath) {
        try {
            const stats = await fs.promises.stat(filePath);
            if (stats.size > this.config.maxFileSize) {
                throw new CSVImportError(`File size exceeds limit of ${this.config.maxFileSize / 1024 / 1024}MB.`, {
                    fileSize: stats.size,
                });
            }
            if (path.extname(filePath).toLowerCase() !== '.csv') {
                throw new CSVImportError('Invalid file type. Only .csv files are accepted.', { filePath });
            }
        } catch (e) {
            if (e.code === 'ENOENT') {
                throw new CSVImportError('File does not exist.', { filePath });
            }
            throw e; // Re-throw other stat errors
        }
    }

    /**
     * Parse a CSV file and return validated records using a modern async pipeline.
     */
    async parseCSV(filePath) {
        await this.validateFile(filePath);

        const records = [];
        const errors = [];
        let lineNumber = 1; // Header is line 1

        const fileStream = fs.createReadStream(filePath);
        const csvParser = csv({
            mapHeaders: ({ header }) => header.trim().toLowerCase(),
            skipEmptyLines: true,
            stripBOM: true,
        });

        csvParser.on('headers', (headers) => {
            const missingColumns = this.config.requiredColumns.filter(col => !headers.includes(col));
            if (missingColumns.length > 0) {
                // Destroy the stream to halt processing
                fileStream.destroy(new CSVImportError(`Missing required columns: ${missingColumns.join(', ')}`));
            }
        });

        try {
            await pipeline(
                fileStream,
                csvParser,
                async function* (source) {
                    for await (const data of source) {
                        lineNumber++;
                        try {
                            const record = this.validateRecord(data, lineNumber);
                            yield record;
                        } catch (error) {
                            errors.push(error.message);
                        }
                    }
                }.bind(this),
                async (source) => {
                    for await (const record of source) {
                        records.push(record);
                    }
                }
            );
        } catch (error) {
            debug('Error during CSV stream pipeline:', error);
            // The error from the 'headers' event will be caught here
            throw new CSVImportError(error.message, { streamError: true, underlyingError: error });
        }

        if (errors.length > 0) {
            throw new CSVImportError('CSV contains invalid data.', { errors });
        }

        debug(`✓ Parsed ${records.length} records from ${filePath}`);
        return records;
    }

    /**
     * Validate a single CSV record, throwing a specific error on failure.
     */
    validateRecord(data, lineNumber) {
        const record = {};
        const validationErrors = [];

        this.config.requiredColumns.forEach(field => {
            if (!data[field] || data[field].trim() === '') {
                validationErrors.push(`Missing required field '${field}'`);
            } else {
                record[field] = data[field].trim();
            }
        });

        if (validationErrors.length > 0) {
            throw new Error(`Line ${lineNumber}: ${validationErrors.join(', ')}`);
        }

        record.status = (data.status || 'active').toLowerCase();
        if (!['active', 'inactive'].includes(record.status)) {
            throw new Error(`Line ${lineNumber}: Invalid status '${data.status}'`);
        }

        record.effective_from = data.effective_from || new Date().toISOString().split('T')[0];
        if (!this.isValidDate(record.effective_from)) {
            throw new Error(`Line ${lineNumber}: Invalid effective_from date format '${data.effective_from}'. Use YYYY-MM-DD.`);
        }
        
        record.effective_to = data.effective_to || null;
        if (record.effective_to && !this.isValidDate(record.effective_to)) {
            throw new Error(`Line ${lineNumber}: Invalid effective_to date format '${data.effective_to}'. Use YYYY-MM-DD.`);
        }

        return record;
    }

    /**
     * Import CSV records into the local database within a single transaction.
     */
    async importRecords(filePath, options = {}) {
        const { dryRun = false, replaceExisting = false } = options;
        debug(`${dryRun ? '🧪 DRY RUN:' : '💾'} Importing records from ${filePath}`);

        const records = await this.parseCSV(filePath);
        if (records.length === 0) {
            debug('No valid records found in CSV file. Nothing to import.');
            return { success: true, inserted: 0, updated: 0, skipped: 0, errors: [] };
        }
        debug(`✓ Found ${records.length} valid records to process.`);

        if (dryRun) {
            return {
                success: true,
                dryRun: true,
                ...this.generateImportSummary(records),
            };
        }

        let inserted = 0, updated = 0, skipped = 0;
        const errors = [];

        await this.localDb.beginTransaction();
        try {
            for (const record of records) {
                try {
                    const result = await this.processRecord(record, replaceExisting);
                    if (result.action === 'inserted') inserted++;
                    if (result.action === 'updated') updated++;
                    if (result.action === 'skipped') skipped++;
                } catch (error) {
                    debug(`Error processing record ${record.local_id}:`, error);
                    errors.push(`Record ${record.local_id}: ${error.message}`);
                    // Stop on the first processing error to ensure data integrity.
                    throw new CSVImportError('A processing error occurred, aborting import.', { errors });
                }
            }
            await this.localDb.commitTransaction();
        } catch (error) {
            await this.localDb.rollbackTransaction();
            debug('❌ Import failed, transaction rolled back:', error);
            throw error; // Re-throw the original error
        }

        debug(`✓ Import completed: ${inserted} inserted, ${updated} updated, ${skipped} skipped.`);
        return {
            success: errors.length === 0,
            inserted,
            updated,
            skipped,
            errors,
            ...this.generateImportSummary(records),
        };
    }

    /**
     * Process a single record: generate tokens, hash attributes, and upsert into the DB.
     */
    async processRecord(record, replaceExisting) {
        const studentToken = await this.cryptoHelpers.generateStudentToken(record.local_id);
        const classToken = await this.cryptoHelpers.generateClassToken(record.class_name);
        const attributesHash = await this.cryptoHelpers.generateAttributesHash(record);

        await this.upsertClass(classToken, record.class_name);

        const existingStudent = await this.localDb.get('SELECT attributes_hash FROM students_local WHERE student_token = ?', [studentToken]);

        if (existingStudent) {
            if (!replaceExisting && existingStudent.attributes_hash === attributesHash) {
                return { action: 'skipped' };
            }
            await this.updateStudent(studentToken, classToken, record, attributesHash);
            return { action: 'updated' };
        } else {
            await this.insertStudent(studentToken, classToken, record, attributesHash);
            return { action: 'inserted' };
        }
    }

    async updateStudent(studentToken, classToken, record, attributesHash) {
        await this.localDb.run(`
            UPDATE students_local 
            SET full_name = ?, class_token = ?, status = ?, effective_from = ?, 
                effective_to = ?, attributes_hash = ?, updated_at = CURRENT_TIMESTAMP
            WHERE student_token = ?
        `, [record.full_name, classToken, record.status, record.effective_from, record.effective_to, attributesHash, studentToken]);
        await this.addToOutbox('student', 'update', { student_token: studentToken, ...record });
    }

    async insertStudent(studentToken, classToken, record, attributesHash) {
        await this.localDb.run(`
            INSERT INTO students_local (student_token, local_id, full_name, class_token, status, effective_from, effective_to, attributes_hash)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [studentToken, record.local_id, record.full_name, classToken, record.status, record.effective_from, record.effective_to, attributesHash]);
        await this.addToOutbox('student', 'insert', { student_token: studentToken, ...record });
    }

    /**
     * Upsert a class record.
     */
    async upsertClass(classToken, className) {
        const existing = await this.localDb.get('SELECT 1 FROM classes_local WHERE class_token = ?', [classToken]);
        if (!existing) {
            await this.localDb.run('INSERT INTO classes_local (class_token, class_name) VALUES (?, ?)', [classToken, className]);
            await this.addToOutbox('class', 'insert', { class_token: classToken, class_name: className });
        }
    }

    /**
     * Add a record to the outbox for synchronization.
     */
    async addToOutbox(type, operation, payload) {
        await this.localDb.run('INSERT INTO outbox (type, operation, payload) VALUES (?, ?, ?)', [type, operation, JSON.stringify(payload)]);
    }

    /**
     * Generate a summary of the imported records.
     */
    generateImportSummary(records) {
        const classCounts = records.reduce((acc, rec) => {
            acc[rec.class_name] = (acc[rec.class_name] || 0) + 1;
            return acc;
        }, {});
        const statusCounts = records.reduce((acc, rec) => {
            acc[rec.status] = (acc[rec.status] || 0) + 1;
            return acc;
        }, {});
        return { totalRecords: records.length, classCounts, statusCounts };
    }

    /**
     * Validate a date string (YYYY-MM-DD format).
     */
    isValidDate(dateString) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return false;
        const date = new Date(dateString);
        return date.toISOString().startsWith(dateString);
    }
}

module.exports = CSVImportService;
