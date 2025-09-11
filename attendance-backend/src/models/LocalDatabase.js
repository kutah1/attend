const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

/**
 * Local SQLite database manager for privacy-preserving storage
 * Handles PII data locally while preparing anonymized data for cloud sync
 */
class LocalDatabase {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
  }

  /**
   * Initialize database connection and create tables
   */
  async initialize() {
    return new Promise((resolve, reject) => {
      try {
        // Ensure directory exists
        const dbDir = path.dirname(this.dbPath);
        if (!fs.existsSync(dbDir)) {
          fs.mkdirSync(dbDir, { recursive: true });
        }

        this.db = new sqlite3.Database(this.dbPath, (err) => {
          if (err) {
            console.error('❌ Error opening database:', err.message);
            reject(err);
            return;
          }
          
          console.log('✓ Connected to local SQLite database:', this.dbPath);
          this.createTables()
            .then(resolve)
            .catch(reject);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Create all required tables with proper constraints
   */
  async createTables() {
    const tableQueries = [
      // Students local table - stores PII data
      `CREATE TABLE IF NOT EXISTS students_local (
        student_token TEXT PRIMARY KEY,
        local_id TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        class_token TEXT,
        status TEXT CHECK (status IN ('active','inactive')) DEFAULT 'active',
        effective_from DATE NOT NULL,
        effective_to DATE,
        attributes_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Classes local table
      `CREATE TABLE IF NOT EXISTS classes_local (
        class_token TEXT PRIMARY KEY,
        class_name TEXT NOT NULL UNIQUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Attendance local table
      `CREATE TABLE IF NOT EXISTS attendance_local (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_token TEXT NOT NULL,
        att_date DATE NOT NULL,
        period TEXT,
        status TEXT CHECK (status IN ('present','absent','late')) NOT NULL,
        reason_code TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (student_token) REFERENCES students_local(student_token),
        UNIQUE(student_token, att_date, period)
      )`,

      // Outbox table for sync queue
      `CREATE TABLE IF NOT EXISTS outbox (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT CHECK (type IN ('student','attendance','class')) NOT NULL,
        operation TEXT CHECK (operation IN ('insert','update','delete')) NOT NULL,
        payload TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        attempts INTEGER DEFAULT 0,
        last_error TEXT,
        last_attempt_at DATETIME,
        synced_at DATETIME
      )`,

      // Sync metadata table
      `CREATE TABLE IF NOT EXISTS sync_metadata (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`
    ];

    const indexQueries = [
      'CREATE INDEX IF NOT EXISTS idx_students_local_class ON students_local(class_token)',
      'CREATE INDEX IF NOT EXISTS idx_students_local_status ON students_local(status)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_local_date ON attendance_local(att_date DESC)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_local_student ON attendance_local(student_token, att_date DESC)',
      'CREATE INDEX IF NOT EXISTS idx_outbox_unsynced ON outbox(type, synced_at) WHERE synced_at IS NULL',
      'CREATE INDEX IF NOT EXISTS idx_outbox_retry ON outbox(attempts, last_attempt_at) WHERE synced_at IS NULL'
    ];

    const triggerQueries = [
      // Update timestamp trigger for students
      `CREATE TRIGGER IF NOT EXISTS update_students_timestamp 
       AFTER UPDATE ON students_local
       BEGIN
         UPDATE students_local SET updated_at = CURRENT_TIMESTAMP WHERE student_token = NEW.student_token;
       END`,

      // Update sync metadata timestamp
      `CREATE TRIGGER IF NOT EXISTS update_sync_metadata_timestamp 
       AFTER UPDATE ON sync_metadata
       BEGIN
         UPDATE sync_metadata SET updated_at = CURRENT_TIMESTAMP WHERE key = NEW.key;
       END`
    ];

    const allQueries = [...tableQueries, ...indexQueries, ...triggerQueries];

    for (const query of allQueries) {
      await this.run(query);
    }

    console.log('✓ Local database tables and indexes created');
  }

  /**
   * Run a SQL query (wrapper for promise handling)
   */
  async run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) {
          console.error('❌ Database error:', err.message);
          console.error('Query:', sql);
          reject(err);
        } else {
          resolve({ id: this.lastID, changes: this.changes });
        }
      });
    });
  }

  /**
   * Get a single row
   */
  async get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          console.error('❌ Database error:', err.message);
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * Get all rows matching query
   */
  async all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          console.error('❌ Database error:', err.message);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Begin transaction
   */
  async beginTransaction() {
    await this.run('BEGIN TRANSACTION');
  }

  /**
   * Commit transaction
   */
  async commitTransaction() {
    await this.run('COMMIT');
  }

  /**
   * Rollback transaction
   */
  async rollbackTransaction() {
    await this.run('ROLLBACK');
  }

  /**
   * Close database connection
   */
  async close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            console.error('❌ Error closing database:', err.message);
            reject(err);
          } else {
            console.log('✓ Database connection closed');
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * Get database statistics
   */
  async getStats() {
    const queries = [
      { name: 'students', sql: 'SELECT COUNT(*) as count FROM students_local' },
      { name: 'active_students', sql: 'SELECT COUNT(*) as count FROM students_local WHERE status = "active"' },
      { name: 'classes', sql: 'SELECT COUNT(*) as count FROM classes_local' },
      { name: 'attendance_records', sql: 'SELECT COUNT(*) as count FROM attendance_local' },
      { name: 'pending_sync', sql: 'SELECT COUNT(*) as count FROM outbox WHERE synced_at IS NULL' },
      { name: 'last_attendance', sql: 'SELECT MAX(att_date) as date FROM attendance_local' }
    ];

    const stats = {};
    for (const query of queries) {
      try {
        const result = await this.get(query.sql);
        stats[query.name] = result.count || result.date || 0;
      } catch (error) {
        console.error(`Error getting ${query.name} stats:`, error.message);
        stats[query.name] = 'error';
      }
    }

    return stats;
  }

  /**
   * Health check - verify database is accessible
   */
  async healthCheck() {
    try {
      await this.get('SELECT 1 as test');
      return { status: 'healthy', dbPath: this.dbPath };
    } catch (error) {
      return { status: 'error', error: error.message, dbPath: this.dbPath };
    }
  }
}

module.exports = LocalDatabase;
