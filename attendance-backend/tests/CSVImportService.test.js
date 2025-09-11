const fs = require('fs');
const CSVImportService = require('../src/services/CSVImportService');
const LocalDatabase = require('../src/models/LocalDatabase');
const CryptoHelpers = require('../src/utils/cryptoHelpers');

/**
 * Test suite for CSV import functionality
 * Verifies parsing, validation, tokenization, and database operations
 */
describe('CSVImportService', () => {
  let db;
  let cryptoHelpers;
  let importService;
  let testCsvPath;
  
  beforeEach(async () => {
    db = new LocalDatabase('./tests/data/test.db');
    await db.initialize();
    
    cryptoHelpers = new CryptoHelpers('./tests/data/test_salt.txt');
    importService = new CSVImportService(db, cryptoHelpers);
    
    testCsvPath = './tests/data/test_roster.csv';
  });
  
  afterEach(async () => {
    if (db) {
      await db.close();
    }
    
    if (fs.existsSync(testCsvPath)) {
      fs.unlinkSync(testCsvPath);
    }
  });

  describe('CSV Validation', () => {
    test('should validate file existence', async () => {
      const validation = await importService.validateFile('./nonexistent.csv');
      
      expect(validation.valid).toBe(false);
      expect(validation.errors[0]).toContain('does not exist');
    });

    test('should validate file size', async () => {
      // Create a large file (mock)
      const largeContent = 'x'.repeat(11 * 1024 * 1024); // 11MB
      fs.writeFileSync(testCsvPath, largeContent);
      
      const validation = await importService.validateFile(testCsvPath);
      
      expect(validation.valid).toBe(false);
      expect(validation.errors[0]).toContain('too large');
    });

    test('should validate file extension', async () => {
      const txtPath = './tests/data/test.txt';
      fs.writeFileSync(txtPath, 'test');
      
      const validation = await importService.validateFile(txtPath);
      
      expect(validation.valid).toBe(false);
      expect(validation.errors[0]).toContain('Invalid file type');
      
      fs.unlinkSync(txtPath);
    });

    test('should pass validation for valid CSV', async () => {
      const csvContent = global.testUtils.generateTestCSV([
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' }
      ]);
      
      fs.writeFileSync(testCsvPath, csvContent);
      
      const validation = await importService.validateFile(testCsvPath);
      
      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });
  });

  describe('CSV Parsing', () => {
    test('should parse valid CSV with required columns', async () => {
      const testRecords = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' },
        { local_id: 'S002', full_name: 'Jane Smith', class_name: 'Grade 5B' }
      ];
      
      const csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      const result = await importService.parseCSV(testCsvPath);
      
      expect(result.records).toHaveLength(2);
      expect(result.records[0].local_id).toBe('S001');
      expect(result.records[0].full_name).toBe('John Doe');
      expect(result.records[0].status).toBe('active'); // default
    });

    test('should handle optional columns', async () => {
      const csvContent = `local_id,full_name,class_name,status,effective_from
S001,John Doe,Grade 5A,inactive,2024-01-15`;
      
      fs.writeFileSync(testCsvPath, csvContent);
      
      const result = await importService.parseCSV(testCsvPath);
      
      expect(result.records[0].status).toBe('inactive');
      expect(result.records[0].effective_from).toBe('2024-01-15');
    });

    test('should reject CSV with missing required columns', async () => {
      const csvContent = `id,name,class
S001,John Doe,Grade 5A`;
      
      fs.writeFileSync(testCsvPath, csvContent);
      
      await expect(importService.parseCSV(testCsvPath)).rejects.toThrow('Missing required columns');
    });

    test('should validate individual records', async () => {
      const csvContent = `local_id,full_name,class_name,status
S001,John Doe,Grade 5A,active
,Jane Smith,Grade 5B,active
S003,,Grade 5C,active
S004,Bob Jones,Grade 5D,invalid_status`;
      
      fs.writeFileSync(testCsvPath, csvContent);
      
      await expect(importService.parseCSV(testCsvPath)).rejects.toThrow();
    });

    test('should handle date validation', async () => {
      const csvContent = `local_id,full_name,class_name,effective_from
S001,John Doe,Grade 5A,2024-13-45`;
      
      fs.writeFileSync(testCsvPath, csvContent);
      
      await expect(importService.parseCSV(testCsvPath)).rejects.toThrow();
    });
  });

  describe('Record Processing and Tokenization', () => {
    test('should generate consistent tokens for same input', async () => {
      const testRecords = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' }
      ];
      
      const csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      // Import twice
      const result1 = await importService.importRecords(testCsvPath, { dryRun: true });
      const result2 = await importService.importRecords(testCsvPath, { dryRun: true });
      
      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
    });

    test('should detect changes via attributes hash', async () => {
      const testRecords = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' }
      ];
      
      let csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      // First import
      await importService.importRecords(testCsvPath);
      
      // Modify name and re-import
      testRecords[0].full_name = 'John Smith';
      csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      const result = await importService.importRecords(testCsvPath);
      
      expect(result.recordsUpdated).toBe(1);
    });

    test('should skip records with no changes', async () => {
      const testRecords = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' }
      ];
      
      const csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      // First import
      await importService.importRecords(testCsvPath);
      
      // Second import (no changes)
      const result = await importService.importRecords(testCsvPath);
      
      expect(result.recordsSkipped).toBe(1);
      expect(result.recordsProcessed).toBe(0);
    });
  });

  describe('Database Integration', () => {
    test('should insert new records correctly', async () => {
      const testRecords = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' },
        { local_id: 'S002', full_name: 'Jane Smith', class_name: 'Grade 5B' }
      ];
      
      const csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      const result = await importService.importRecords(testCsvPath);
      
      expect(result.success).toBe(true);
      expect(result.recordsProcessed).toBe(2);
      
      // Verify database contents
      const students = await db.all('SELECT * FROM students_local');
      const classes = await db.all('SELECT * FROM classes_local');
      
      expect(students).toHaveLength(2);
      expect(classes).toHaveLength(2); // Grade 5A and Grade 5B
      
      // Verify tokens were generated
      expect(students[0].student_token).toHaveLength(64);
      expect(students[0].class_token).toHaveLength(64);
    });

    test('should handle duplicate local_id gracefully', async () => {
      // Insert first record
      const testRecords1 = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' }
      ];
      
      let csvContent = global.testUtils.generateTestCSV(testRecords1);
      fs.writeFileSync(testCsvPath, csvContent);
      
      await importService.importRecords(testCsvPath);
      
      // Try to insert another record with same local_id but different name
      const testRecords2 = [
        { local_id: 'S001', full_name: 'Jane Smith', class_name: 'Grade 5A' }
      ];
      
      csvContent = global.testUtils.generateTestCSV(testRecords2);
      fs.writeFileSync(testCsvPath, csvContent);
      
      const result = await importService.importRecords(testCsvPath);
      
      // Should update, not create new record
      expect(result.recordsUpdated).toBe(1);
      
      const students = await db.all('SELECT * FROM students_local');
      expect(students).toHaveLength(1);
      expect(students[0].full_name).toBe('Jane Smith');
    });

    test('should populate outbox for sync', async () => {
      const testRecords = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' }
      ];
      
      const csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      await importService.importRecords(testCsvPath);
      
      // Check outbox
      const outboxItems = await db.all('SELECT * FROM outbox WHERE synced_at IS NULL');
      
      expect(outboxItems.length).toBeGreaterThan(0);
      
      // Should have both student and class records
      const types = outboxItems.map(item => item.type);
      expect(types).toContain('student');
      expect(types).toContain('class');
    });
  });

  describe('Error Handling and Resilience', () => {
    test('should handle transaction rollback on error', async () => {
      const testRecords = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' },
        { local_id: 'S002', full_name: 'Jane Smith', class_name: 'Grade 5B' }
      ];
      
      const csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      // Mock a database error during processing
      const originalRun = db.run;
      let callCount = 0;
      
      db.run = jest.fn().mockImplementation((...args) => {
        callCount++;
        if (callCount === 3) { // Fail on third call
          throw new Error('Simulated database error');
        }
        return originalRun.apply(db, args);
      });
      
      await expect(importService.importRecords(testCsvPath)).rejects.toThrow();
      
      // Verify rollback - no records should be inserted
      db.run = originalRun; // Restore original method
      const students = await db.all('SELECT * FROM students_local');
      expect(students).toHaveLength(0);
    });

    test('should provide detailed error reporting', async () => {
      const csvContent = `local_id,full_name,class_name,status
S001,John Doe,Grade 5A,active
S002,,Grade 5B,active
S003,Jane Smith,,active`;
      
      fs.writeFileSync(testCsvPath, csvContent);
      
      await expect(importService.importRecords(testCsvPath)).rejects.toThrow();
    });
  });

  describe('Dry Run Mode', () => {
    test('should preview import without making changes', async () => {
      const testRecords = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' },
        { local_id: 'S002', full_name: 'Jane Smith', class_name: 'Grade 5B' }
      ];
      
      const csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      const result = await importService.importRecords(testCsvPath, { dryRun: true });
      
      expect(result.success).toBe(true);
      expect(result.dryRun).toBe(true);
      expect(result.recordsProcessed).toBe(2);
      
      // Verify no database changes
      const students = await db.all('SELECT * FROM students_local');
      expect(students).toHaveLength(0);
    });

    test('should provide accurate summary in dry run', async () => {
      const testRecords = [
        { local_id: 'S001', full_name: 'John Doe', class_name: 'Grade 5A' },
        { local_id: 'S002', full_name: 'Jane Smith', class_name: 'Grade 5A' },
        { local_id: 'S003', full_name: 'Bob Johnson', class_name: 'Grade 5B' }
      ];
      
      const csvContent = global.testUtils.generateTestCSV(testRecords);
      fs.writeFileSync(testCsvPath, csvContent);
      
      const result = await importService.importRecords(testCsvPath, { dryRun: true });
      
      expect(result.summary.totalRecords).toBe(3);
      expect(result.summary.classCount).toBe(2);
      expect(result.summary.classCounts['Grade 5A']).toBe(2);
      expect(result.summary.classCounts['Grade 5B']).toBe(1);
    });
  });
});
