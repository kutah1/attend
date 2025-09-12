const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const yup = require('yup');

/**
 * Roster CSV Import Service
 * Handles CSV parsing, validation, and batch import with privacy tokenization
 */
class RosterImporter {
  constructor(privacyEngine) {
    this.engine = privacyEngine;
    this.requiredColumns = ['local_id', 'full_name', 'class_name'];
    this.optionalColumns = ['status', 'effective_from', 'effective_to', 'year_group'];
    this.maxFileSize = 10 * 1024 * 1024; // 10MB
    
    // Validation schema
    this.recordSchema = yup.object({
      local_id: yup.string().required('Local ID is required').trim(),
      full_name: yup.string().required('Full name is required').trim(),
      class_name: yup.string().required('Class name is required').trim(),
      status: yup.string().oneOf(['active', 'inactive'], 'Status must be active or inactive').default('active'),
      effective_from: yup.date().nullable(),
      effective_to: yup.date().nullable(),
      year_group: yup.string().nullable()
    });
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
    return new Promise((resolve, reject) => {
      const records = [];
      const errors = [];
      let headers = null;
      let lineNumber = 0;

      fs.createReadStream(filePath)
        .pipe(csv({
          skipEmptyLines: true,
          skipLinesWithError: false
        }))
        .on('headers', (headerList) => {
          headers = headerList.map(h => h.trim().toLowerCase());
          
          // Check for required columns
          const missingColumns = this.requiredColumns.filter(col => 
            !headers.includes(col.toLowerCase())
          );
          
          if (missingColumns.length > 0) {
            reject(new Error(`Missing required columns: ${missingColumns.join(', ')}`));
            return;
          }
        })
        .on('data', (row) => {
          lineNumber++;
          
          try {
            // Normalize row keys to lowercase
            const normalizedRow = {};
            Object.keys(row).forEach(key => {
              normalizedRow[key.trim().toLowerCase()] = row[key] ? row[key].trim() : '';
            });
            
            // Validate record
            const validatedRecord = this.recordSchema.validateSync(normalizedRow, {
              stripUnknown: true,
              abortEarly: false
            });
            
            // Add line number for error reporting
            validatedRecord._lineNumber = lineNumber;
            records.push(validatedRecord);
            
          } catch (validationError) {
            if (validationError.inner) {
              validationError.inner.forEach(err => {
                errors.push(`Line ${lineNumber + 1}: ${err.message}`);
              });
            } else {
              errors.push(`Line ${lineNumber + 1}: ${validationError.message}`);
            }
          }
        })
        .on('end', () => {
          resolve({ records, errors, totalLines: lineNumber });
        })
        .on('error', (error) => {
          reject(new Error(`CSV parsing error: ${error.message}`));
        });
    });
  }

  /**
   * Import records from CSV file
   */
  async importFromCsv(filePath, options = {}) {
    const { dryRun = false, replaceExisting = false } = options;

    // Validate file
    const fileValidation = await this.validateFile(filePath);
    if (!fileValidation.valid) {
      throw new Error(`File validation failed: ${fileValidation.errors.join(', ')}`);
    }

    // Parse CSV
    const { records, errors: parseErrors, totalLines } = await this.parseCSV(filePath);
    
    const result = {
      studentsAdded: 0,
      studentsUpdated: 0,
      studentsDeactivated: 0,
      classesProcessed: 0,
      errors: [...parseErrors]
    };

    if (records.length === 0) {
        if (parseErrors.length > 0) {
            // If there are parsing errors, we shouldn't proceed, even if no records were produced.
            // The errors are already in the result object, so we can just return it.
            return result;
        }
        // If the file is empty and has no parsing errors, it's a valid scenario (e.g., to deactivate all students).
    }

    if (dryRun) {
      // Dry run - just analyze
      const classes = new Set();
      records.forEach(record => {
        classes.add(record.class_name);
      });
      
      result.studentsAdded = records.length; // Approximate
      result.classesProcessed = classes.size;
      
      return result;
    }

    // --- Start of transactional logic ---
    const db = this.engine.db;
    await new Promise((resolve, reject) => db.run('BEGIN TRANSACTION', err => err ? reject(err) : resolve()));

    try {
      // Get all current student local_ids from the database
      const existingDbStudents = await this.engine.getAllStudentsRaw();
      const existingDbIds = new Map(existingDbStudents.map(s => [s.local_id, s.status]));

      // Get all local_ids from the new CSV
      const csvIds = new Set(records.map(r => r.local_id));

      // Find students to mark as inactive (in DB but not in new CSV)
      const idsToDeactivate = [...existingDbIds.keys()].filter(id => 
        !csvIds.has(id) && existingDbIds.get(id) === 'active'
      );

      // Process records from CSV
      for (const record of records) {
        const upsertResult = await this.engine.upsertStudent(record);
        if (upsertResult.isNew) {
          result.studentsAdded++;
        } else {
          result.studentsUpdated++;
        }
        // Add to outbox for sync
        await this.engine.addToOutbox('student', {
          student_token: upsertResult.studentToken,
          class_token: await this.engine.generateClassToken(record.class_name),
          status: record.status,
        });
      }

      // Deactivate students not in the new roster
      if (idsToDeactivate.length > 0) {
        await this.engine.deactivateStudents(idsToDeactivate);
        result.studentsDeactivated = idsToDeactivate.length;

        // Add deactivations to outbox
        for (const localId of idsToDeactivate) {
          const studentToken = await this.engine.generateStudentToken(localId);
          await this.engine.addToOutbox('student', {
            student_token: studentToken,
            class_token: null, 
            status: 'inactive',
          });
        }
      }
      
      // Process classes
      const classes = new Map();
      records.forEach(record => {
        if (!classes.has(record.class_name)) {
          classes.set(record.class_name, {
            class_name: record.class_name,
            year_group: record.year_group
          });
        }
      });

      for (const [className, classData] of classes) {
        const classResult = await this.engine.upsertClass(classData);
        result.classesProcessed++;
        
        await this.engine.addToOutbox('class', {
          class_token: classResult.classToken,
          class_name: classData.class_name,
          year_group: classData.year_group
        });
      }

      await new Promise((resolve, reject) => db.run('COMMIT', err => err ? reject(err) : resolve()));
      return result;

    } catch (error) {
      await new Promise((resolve, reject) => db.run('ROLLBACK', err => {
          // Don't reject on rollback error, just log it. The primary error is more important.
          if (err) console.error('CRITICAL: Failed to rollback transaction!', err);
          resolve();
      }));
      // Throw a new, more specific error that signals a catastrophic failure.
      throw new Error(`Roster import failed due to a database error and the transaction was rolled back. Original error: ${error.message}`);
    }
  }

  /**
   * Get import summary statistics
   */
  async getImportSummary() {
    const stats = await this.engine.getStats();
    
    return {
      totalStudents: stats.students,
      activeStudents: stats.activeStudents,
      totalClasses: stats.classes,
      attendanceRecords: stats.attendance,
      pendingSync: stats.pendingSync
    };
  }
}

module.exports = RosterImporter;
