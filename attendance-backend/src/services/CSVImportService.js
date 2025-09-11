const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

/**
 * CSV validation and import service
 * Handles roster CSV parsing with robust error handling and validation
 */
class CSVImportService {
  constructor(localDb, cryptoHelpers) {
    this.localDb = localDb;
    this.cryptoHelpers = cryptoHelpers;
    this.requiredColumns = ['local_id', 'full_name', 'class_name'];
    this.optionalColumns = ['status', 'effective_from', 'effective_to'];
    this.maxFileSize = 10 * 1024 * 1024; // 10MB
  }

  /**
   * Validate CSV file before processing
   */
  async validateFile(filePath) {
    const errors = [];
    
    // Check file exists
    if (!fs.existsSync(filePath)) {
      errors.push(`File does not exist: ${filePath}`);
      return { valid: false, errors };
    }
    
    // Check file size
    const stats = fs.statSync(filePath);
    if (stats.size > this.maxFileSize) {
      errors.push(`File too large: ${(stats.size / 1024 / 1024).toFixed(2)}MB (max: 10MB)`);
      return { valid: false, errors };
    }
    
    // Check file extension
    const ext = path.extname(filePath).toLowerCase();
    if (ext !== '.csv') {
      errors.push(`Invalid file type: ${ext} (expected: .csv)`);
      return { valid: false, errors };
    }
    
    return { valid: true, errors: [] };
  }

  /**
   * Parse CSV file and return records with validation
   */
  async parseCSV(filePath) {
    const fileValidation = await this.validateFile(filePath);
    if (!fileValidation.valid) {
      throw new Error(`File validation failed: ${fileValidation.errors.join(', ')}`);
    }

    return new Promise((resolve, reject) => {
      const records = [];
      const errors = [];
      let lineNumber = 1; // Header is line 1
      let headers = null;

      fs.createReadStream(filePath)
        .pipe(csv({
          skipEmptyLines: true,
          stripBOM: true
        }))
        .on('headers', (headerList) => {
          headers = headerList.map(h => h.trim().toLowerCase());
          
          // Validate required columns
          const missingColumns = this.requiredColumns.filter(col => 
            !headers.includes(col.toLowerCase())
          );
          
          if (missingColumns.length > 0) {
            errors.push(`Missing required columns: ${missingColumns.join(', ')}`);
          }
        })
        .on('data', (data) => {
          lineNumber++;
          
          try {
            const record = this.validateRecord(data, lineNumber);
            if (record.errors.length > 0) {
              errors.push(...record.errors);
            } else {
              records.push(record.data);
            }
          } catch (error) {
            errors.push(`Line ${lineNumber}: ${error.message}`);
          }
        })
        .on('end', () => {
          if (errors.length > 0) {
            reject(new Error(`CSV parsing failed:\n${errors.join('\n')}`));
          } else {
            console.log(`✓ Parsed ${records.length} records from ${filePath}`);
            resolve({ records, headers, totalLines: lineNumber - 1 });
          }
        })
        .on('error', (error) => {
          reject(new Error(`CSV read error: ${error.message}`));
        });
    });
  }

  /**
   * Validate individual CSV record
   */
  validateRecord(data, lineNumber) {
    const errors = [];
    const record = {};

    // Normalize keys
    const normalizedData = {};
    Object.keys(data).forEach(key => {
      normalizedData[key.trim().toLowerCase()] = data[key]?.toString().trim();
    });

    // Validate required fields
    this.requiredColumns.forEach(field => {
      const value = normalizedData[field];
      if (!value || value === '') {
        errors.push(`Line ${lineNumber}: Missing required field '${field}'`);
      } else {
        record[field] = value;
      }
    });

    // Process optional fields with defaults
    record.status = normalizedData.status || 'active';
    if (!['active', 'inactive'].includes(record.status)) {
      errors.push(`Line ${lineNumber}: Invalid status '${record.status}' (must be 'active' or 'inactive')`);
    }

    // Handle dates
    record.effective_from = normalizedData.effective_from || new Date().toISOString().split('T')[0];
    record.effective_to = normalizedData.effective_to || null;

    // Validate dates if provided
    if (record.effective_from && !this.isValidDate(record.effective_from)) {
      errors.push(`Line ${lineNumber}: Invalid effective_from date '${record.effective_from}'`);
    }

    if (record.effective_to && !this.isValidDate(record.effective_to)) {
      errors.push(`Line ${lineNumber}: Invalid effective_to date '${record.effective_to}'`);
    }

    // Validate local_id uniqueness will be handled at database level
    if (record.local_id && record.local_id.length > 50) {
      errors.push(`Line ${lineNumber}: local_id too long (max 50 characters)`);
    }

    if (record.full_name && record.full_name.length > 100) {
      errors.push(`Line ${lineNumber}: full_name too long (max 100 characters)`);
    }

    if (record.class_name && record.class_name.length > 50) {
      errors.push(`Line ${lineNumber}: class_name too long (max 50 characters)`);
    }

    return { data: record, errors };
  }

  /**
   * Import CSV records into local database
   */
  async importRecords(filePath, options = {}) {
    const { dryRun = false, replaceExisting = false } = options;
    
    console.log(`${dryRun ? '🧪 DRY RUN:' : '💾'} Importing records from ${filePath}`);
    
    // Parse CSV
    const parseResult = await this.parseCSV(filePath);
    const { records } = parseResult;
    
    if (records.length === 0) {
      throw new Error('No valid records found in CSV file');
    }

    console.log(`✓ Found ${records.length} valid records to process`);

    if (dryRun) {
      return {
        success: true,
        dryRun: true,
        recordsProcessed: records.length,
        summary: this.generateImportSummary(records)
      };
    }

    // Process records in transaction
    let recordsProcessed = 0;
    let recordsSkipped = 0;
    let recordsUpdated = 0;
    const errors = [];

    try {
      await this.localDb.beginTransaction();

      for (const record of records) {
        try {
          const result = await this.processRecord(record, replaceExisting);
          
          if (result.action === 'inserted') {
            recordsProcessed++;
          } else if (result.action === 'updated') {
            recordsUpdated++;
          } else if (result.action === 'skipped') {
            recordsSkipped++;
          }
          
        } catch (error) {
          errors.push(`Error processing ${record.local_id}: ${error.message}`);
          if (errors.length > 10) {
            throw new Error('Too many processing errors, aborting import');
          }
        }
      }

      await this.commitTransaction();
      
      console.log(`✓ Import completed: ${recordsProcessed} inserted, ${recordsUpdated} updated, ${recordsSkipped} skipped`);
      
      return {
        success: true,
        recordsProcessed,
        recordsUpdated,
        recordsSkipped,
        errors,
        summary: this.generateImportSummary(records)
      };

    } catch (error) {
      await this.localDb.rollbackTransaction();
      console.error('❌ Import failed, transaction rolled back:', error.message);
      throw error;
    }
  }

  /**
   * Process individual record - generate tokens and store
   */
  async processRecord(record, replaceExisting) {
    // Generate tokens
    const studentToken = await this.cryptoHelpers.generateStudentToken(record.local_id);
    const classToken = await this.cryptoHelpers.generateClassToken(record.class_name);
    
    // Generate attributes hash for change detection
    const attributesHash = await this.cryptoHelpers.generateAttributesHash({
      local_id: record.local_id,
      full_name: record.full_name,
      class_name: record.class_name,
      status: record.status,
      effective_from: record.effective_from,
      effective_to: record.effective_to
    });

    // Insert or update class
    await this.upsertClass(classToken, record.class_name);

    // Check if student exists
    const existingStudent = await this.localDb.get(
      'SELECT * FROM students_local WHERE student_token = ?',
      [studentToken]
    );

    if (existingStudent) {
      if (!replaceExisting && existingStudent.attributes_hash === attributesHash) {
        return { action: 'skipped', reason: 'no changes detected' };
      }

      // Update existing student
      await this.localDb.run(`
        UPDATE students_local 
        SET full_name = ?, class_token = ?, status = ?, effective_from = ?, 
            effective_to = ?, attributes_hash = ?, updated_at = CURRENT_TIMESTAMP
        WHERE student_token = ?
      `, [
        record.full_name, classToken, record.status, 
        record.effective_from, record.effective_to, attributesHash, studentToken
      ]);

      // Add to outbox for sync
      await this.addToOutbox('student', 'update', {
        student_token: studentToken,
        class_token: classToken,
        status: record.status,
        effective_from: record.effective_from,
        effective_to: record.effective_to,
        attributes_hash: attributesHash
      });

      return { action: 'updated' };
    } else {
      // Insert new student
      await this.localDb.run(`
        INSERT INTO students_local 
        (student_token, local_id, full_name, class_token, status, effective_from, effective_to, attributes_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        studentToken, record.local_id, record.full_name, classToken,
        record.status, record.effective_from, record.effective_to, attributesHash
      ]);

      // Add to outbox for sync
      await this.addToOutbox('student', 'insert', {
        student_token: studentToken,
        class_token: classToken,
        status: record.status,
        effective_from: record.effective_from,
        effective_to: record.effective_to,
        attributes_hash: attributesHash
      });

      return { action: 'inserted' };
    }
  }

  /**
   * Upsert class record
   */
  async upsertClass(classToken, className) {
    const existing = await this.localDb.get(
      'SELECT * FROM classes_local WHERE class_token = ?',
      [classToken]
    );

    if (!existing) {
      await this.localDb.run(
        'INSERT INTO classes_local (class_token, class_name) VALUES (?, ?)',
        [classToken, className]
      );

      await this.addToOutbox('class', 'insert', {
        class_token: classToken,
        class_name: className
      });
    }
  }

  /**
   * Add record to outbox for sync
   */
  async addToOutbox(type, operation, payload) {
    await this.localDb.run(`
      INSERT INTO outbox (type, operation, payload)
      VALUES (?, ?, ?)
    `, [type, operation, JSON.stringify(payload)]);
  }

  /**
   * Generate import summary
   */
  generateImportSummary(records) {
    const classCounts = {};
    const statusCounts = { active: 0, inactive: 0 };

    records.forEach(record => {
      // Count by class
      classCounts[record.class_name] = (classCounts[record.class_name] || 0) + 1;
      
      // Count by status
      statusCounts[record.status] = (statusCounts[record.status] || 0) + 1;
    });

    return {
      totalRecords: records.length,
      classCounts,
      statusCounts,
      classCount: Object.keys(classCounts).length
    };
  }

  /**
   * Validate date string (YYYY-MM-DD format)
   */
  isValidDate(dateString) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return false;
    }
    
    const date = new Date(dateString);
    return date instanceof Date && !isNaN(date) && date.toISOString().startsWith(dateString);
  }
}

module.exports = CSVImportService;
