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
    
    if (records.length === 0) {
      throw new Error('No valid records found in CSV file');
    }
    
    const result = {
      totalRecords: records.length,
      studentsProcessed: 0,
      classesProcessed: 0,
      recordsUpdated: 0,
      recordsSkipped: 0,
      errors: [...parseErrors]
    };
    
    if (dryRun) {
      // Dry run - just analyze
      const classes = new Set();
      records.forEach(record => {
        classes.add(record.class_name);
      });
      
      result.studentsProcessed = records.length;
      result.classesProcessed = classes.size;
      
      return result;
    }
    
    // Process records in batches
    const batchSize = 100;
    const classes = new Map();
    
    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      
      for (const record of batch) {
        try {
          // Track unique classes
          if (!classes.has(record.class_name)) {
            classes.set(record.class_name, {
              class_name: record.class_name,
              year_group: record.year_group
            });
          }
          
          // Upsert student
          const studentResult = await this.engine.upsertStudent(record);
          
          if (studentResult.changes > 0) {
            result.recordsUpdated++;
          }
          
          result.studentsProcessed++;
          
          // Add to outbox for sync
          await this.engine.addToOutbox('student', {
            student_token: studentResult.studentToken,
            class_token: await this.engine.generateClassToken(record.class_name),
            status: record.status,
            effective_from: record.effective_from,
            effective_to: record.effective_to
          });
          
        } catch (error) {
          result.errors.push(`Line ${record._lineNumber}: ${error.message}`);
        }
      }
    }
    
    // Insert classes
    for (const [className, classData] of classes) {
      try {
        const classResult = await this.engine.upsertClass(classData);
        result.classesProcessed++;
        
        // Add to outbox for sync
        await this.engine.addToOutbox('class', {
          class_token: classResult.classToken,
          class_name: classData.class_name,
          year_group: classData.year_group
        });
        
      } catch (error) {
        result.errors.push(`Class ${className}: ${error.message}`);
      }
    }
    
    return result;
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
