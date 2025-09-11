const LocalDatabase = require('../src/models/LocalDatabase');

/**
 * Test suite for local SQLite database operations
 * Verifies CRUD operations, constraints, and data integrity
 */
describe('LocalDatabase', () => {
  let db;
  
  beforeEach(async () => {
    db = new LocalDatabase('./tests/data/test.db');
    await db.initialize();
  });
  
  afterEach(async () => {
    if (db) {
      await db.close();
    }
  });

  describe('Database Initialization', () => {
    test('should create all required tables', async () => {
      const tables = await db.all(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name NOT LIKE 'sqlite_%'
      `);
      
      const tableNames = tables.map(t => t.name);
      
      expect(tableNames).toContain('students_local');
      expect(tableNames).toContain('classes_local');
      expect(tableNames).toContain('attendance_local');
      expect(tableNames).toContain('outbox');
      expect(tableNames).toContain('sync_metadata');
    });

    test('should create indexes', async () => {
      const indexes = await db.all(`
        SELECT name FROM sqlite_master 
        WHERE type='index' AND name NOT LIKE 'sqlite_%'
      `);
      
      expect(indexes.length).toBeGreaterThan(0);
    });
  });

  describe('Student Operations', () => {
    test('should insert student record', async () => {
      const studentData = {
        student_token: 'token123',
        local_id: 'student001',
        full_name: 'John Doe',
        class_token: 'class_a',
        status: 'active',
        effective_from: '2024-01-01',
        attributes_hash: 'hash123'
      };
      
      const result = await db.run(`
        INSERT INTO students_local 
        (student_token, local_id, full_name, class_token, status, effective_from, attributes_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        studentData.student_token,
        studentData.local_id,
        studentData.full_name,
        studentData.class_token,
        studentData.status,
        studentData.effective_from,
        studentData.attributes_hash
      ]);
      
      expect(result.changes).toBe(1);
      
      // Verify insertion
      const student = await db.get(
        'SELECT * FROM students_local WHERE student_token = ?',
        [studentData.student_token]
      );
      
      expect(student.full_name).toBe(studentData.full_name);
      expect(student.status).toBe(studentData.status);
    });

    test('should enforce unique constraints', async () => {
      const studentData = {
        student_token: 'token123',
        local_id: 'student001',
        full_name: 'John Doe',
        class_token: 'class_a',
        status: 'active',
        effective_from: '2024-01-01',
        attributes_hash: 'hash123'
      };
      
      // Insert first record
      await db.run(`
        INSERT INTO students_local 
        (student_token, local_id, full_name, class_token, status, effective_from, attributes_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, Object.values(studentData));
      
      // Try to insert duplicate local_id
      await expect(db.run(`
        INSERT INTO students_local 
        (student_token, local_id, full_name, class_token, status, effective_from, attributes_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, ['token456', 'student001', 'Jane Doe', 'class_a', 'active', '2024-01-01', 'hash456']))
        .rejects.toThrow();
    });

    test('should validate status values', async () => {
      await expect(db.run(`
        INSERT INTO students_local 
        (student_token, local_id, full_name, class_token, status, effective_from, attributes_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, ['token123', 'student001', 'John Doe', 'class_a', 'invalid_status', '2024-01-01', 'hash123']))
        .rejects.toThrow();
    });
  });

  describe('Attendance Operations', () => {
    beforeEach(async () => {
      // Insert test student and class
      await db.run(`
        INSERT INTO students_local 
        (student_token, local_id, full_name, class_token, status, effective_from, attributes_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, ['token123', 'student001', 'John Doe', 'class_a', 'active', '2024-01-01', 'hash123']);
    });

    test('should insert attendance record', async () => {
      const result = await db.run(`
        INSERT INTO attendance_local 
        (student_token, att_date, period, status, reason_code)
        VALUES (?, ?, ?, ?, ?)
      `, ['token123', '2024-01-15', 'Period 1', 'present', null]);
      
      expect(result.changes).toBe(1);
      expect(result.id).toBeGreaterThan(0);
    });

    test('should enforce attendance status values', async () => {
      await expect(db.run(`
        INSERT INTO attendance_local 
        (student_token, att_date, period, status)
        VALUES (?, ?, ?, ?)
      `, ['token123', '2024-01-15', 'Period 1', 'invalid_status']))
        .rejects.toThrow();
    });

    test('should enforce unique attendance constraint', async () => {
      // Insert first record
      await db.run(`
        INSERT INTO attendance_local 
        (student_token, att_date, period, status)
        VALUES (?, ?, ?, ?)
      `, ['token123', '2024-01-15', 'Period 1', 'present']);
      
      // Try to insert duplicate
      await expect(db.run(`
        INSERT INTO attendance_local 
        (student_token, att_date, period, status)
        VALUES (?, ?, ?, ?)
      `, ['token123', '2024-01-15', 'Period 1', 'absent']))
        .rejects.toThrow();
    });

    test('should handle INSERT OR REPLACE for attendance updates', async () => {
      // Insert initial record
      await db.run(`
        INSERT INTO attendance_local 
        (student_token, att_date, period, status)
        VALUES (?, ?, ?, ?)
      `, ['token123', '2024-01-15', 'Period 1', 'present']);
      
      // Update with INSERT OR REPLACE
      await db.run(`
        INSERT OR REPLACE INTO attendance_local 
        (student_token, att_date, period, status, reason_code)
        VALUES (?, ?, ?, ?, ?)
      `, ['token123', '2024-01-15', 'Period 1', 'late', 'Traffic']);
      
      // Verify update
      const record = await db.get(`
        SELECT * FROM attendance_local 
        WHERE student_token = ? AND att_date = ? AND period = ?
      `, ['token123', '2024-01-15', 'Period 1']);
      
      expect(record.status).toBe('late');
      expect(record.reason_code).toBe('Traffic');
    });
  });

  describe('Outbox Operations', () => {
    test('should insert outbox records', async () => {
      const payload = {
        student_token: 'token123',
        class_token: 'class_a',
        status: 'active'
      };
      
      const result = await db.run(`
        INSERT INTO outbox (type, operation, payload)
        VALUES (?, ?, ?)
      `, ['student', 'insert', JSON.stringify(payload)]);
      
      expect(result.changes).toBe(1);
      
      // Verify insertion
      const outboxItem = await db.get(
        'SELECT * FROM outbox WHERE id = ?',
        [result.id]
      );
      
      expect(outboxItem.type).toBe('student');
      expect(outboxItem.operation).toBe('insert');
      expect(JSON.parse(outboxItem.payload)).toEqual(payload);
    });

    test('should track sync status', async () => {
      await db.run(`
        INSERT INTO outbox (type, operation, payload)
        VALUES (?, ?, ?)
      `, ['student', 'insert', '{}']);
      
      const unsynced = await db.all(
        'SELECT * FROM outbox WHERE synced_at IS NULL'
      );
      
      expect(unsynced.length).toBe(1);
      
      // Mark as synced
      await db.run(`
        UPDATE outbox SET synced_at = CURRENT_TIMESTAMP WHERE id = ?
      `, [unsynced[0].id]);
      
      const stillUnsynced = await db.all(
        'SELECT * FROM outbox WHERE synced_at IS NULL'
      );
      
      expect(stillUnsynced.length).toBe(0);
    });
  });

  describe('Statistics and Health', () => {
    beforeEach(async () => {
      // Insert test data
      await db.run(`
        INSERT INTO classes_local (class_token, class_name)
        VALUES ('class_a', 'Grade 5A')
      `);
      
      await db.run(`
        INSERT INTO students_local 
        (student_token, local_id, full_name, class_token, status, effective_from, attributes_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, ['token123', 'student001', 'John Doe', 'class_a', 'active', '2024-01-01', 'hash123']);
      
      await db.run(`
        INSERT INTO attendance_local 
        (student_token, att_date, period, status)
        VALUES (?, ?, ?, ?)
      `, ['token123', '2024-01-15', 'Period 1', 'present']);
    });

    test('should provide accurate statistics', async () => {
      const stats = await db.getStats();
      
      expect(stats.students).toBe(1);
      expect(stats.active_students).toBe(1);
      expect(stats.classes).toBe(1);
      expect(stats.attendance_records).toBe(1);
      expect(stats.pending_sync).toBe(0);
    });

    test('should report health status', async () => {
      const health = await db.healthCheck();
      
      expect(health.status).toBe('healthy');
      expect(health.dbPath).toBe('./tests/data/test.db');
    });
  });

  describe('Transactions', () => {
    test('should support transactions', async () => {
      await db.beginTransaction();
      
      try {
        await db.run(`
          INSERT INTO classes_local (class_token, class_name)
          VALUES ('class_b', 'Grade 5B')
        `);
        
        await db.run(`
          INSERT INTO students_local 
          (student_token, local_id, full_name, class_token, status, effective_from, attributes_hash)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `, ['token456', 'student002', 'Jane Doe', 'class_b', 'active', '2024-01-01', 'hash456']);
        
        await db.commitTransaction();
        
        // Verify both records exist
        const student = await db.get(
          'SELECT * FROM students_local WHERE student_token = ?',
          ['token456']
        );
        
        expect(student).toBeTruthy();
        
      } catch (error) {
        await db.rollbackTransaction();
        throw error;
      }
    });

    test('should rollback on error', async () => {
      await db.beginTransaction();
      
      try {
        await db.run(`
          INSERT INTO students_local 
          (student_token, local_id, full_name, class_token, status, effective_from, attributes_hash)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `, ['token789', 'student003', 'Bob Doe', 'class_c', 'active', '2024-01-01', 'hash789']);
        
        // This should fail due to invalid status
        await db.run(`
          INSERT INTO students_local 
          (student_token, local_id, full_name, class_token, status, effective_from, attributes_hash)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `, ['token999', 'student004', 'Alice Doe', 'class_c', 'invalid_status', '2024-01-01', 'hash999']);
        
        await db.commitTransaction();
        
      } catch (error) {
        await db.rollbackTransaction();
        
        // Verify first record was not inserted
        const student = await db.get(
          'SELECT * FROM students_local WHERE student_token = ?',
          ['token789']
        );
        
        expect(student).toBeFalsy();
      }
    });
  });
});
