const crypto = require('crypto');
const path = require('path');
const fs = require('fs-extra');
const sqlite3 = require('sqlite3').verbose();
const { promisify } = require('util');

/**
 * Privacy Engine - Core tokenization and local storage system
 * Handles per-school salt generation, deterministic tokenization,
 * and local SQLite database management for PII protection
 */
class PrivacyEngine {
  constructor(dataDir = './data') {
    this.dataDir = dataDir;
    this.saltPath = path.join(dataDir, 'salt.txt');
    this.dbPath = path.join(dataDir, 'local.db');
    this.salt = null;
    this.db = null;
  }

  /**
   * Initialize the privacy engine
   */
  async initialize() {
    // Ensure data directory exists
    await fs.ensureDir(this.dataDir);
    
    // Set restrictive permissions on data directory
    try {
      await fs.chmod(this.dataDir, 0o700);
    } catch (err) {
      // Ignore on Windows where chmod doesn't work the same way
    }
    
    // Load or generate salt
    await this.ensureSalt();
    
    // Initialize database
    await this.initializeDatabase();
  }

  /**
   * Reset the privacy engine (delete salt and database)
   */
  async reset() {
    if (this.db) {
      await this.closeDatabase();
    }
    
    if (await fs.pathExists(this.saltPath)) {
      await fs.remove(this.saltPath);
    }
    
    if (await fs.pathExists(this.dbPath)) {
      await fs.remove(this.dbPath);
    }
    
    this.salt = null;
  }

  /**
   * Ensure salt file exists and is loaded
   */
  async ensureSalt() {
    if (await fs.pathExists(this.saltPath)) {
      // Load existing salt
      this.salt = await fs.readFile(this.saltPath, 'utf8');
    } else {
      // Generate new salt
      this.salt = crypto.randomBytes(32).toString('base64');
      await fs.writeFile(this.saltPath, this.salt, 'utf8');
      
      // Set restrictive permissions on salt file
      try {
        await fs.chmod(this.saltPath, 0o600);
      } catch (err) {
        // Ignore on Windows
      }
    }
  }

  /**
   * Initialize SQLite database with schema
   */
  async initializeDatabase() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          reject(err);
          return;
        }
        
        // Create tables
        const schema = `
          -- Students table (PII stored locally)
          CREATE TABLE IF NOT EXISTS students_local (
            student_token TEXT PRIMARY KEY,
            local_id TEXT UNIQUE NOT NULL,
            full_name TEXT NOT NULL,
            class_token TEXT NOT NULL,
            status TEXT CHECK (status IN ('active','inactive')) DEFAULT 'active',
            effective_from DATE,
            effective_to DATE,
            attributes_hash TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          );

          -- Classes table
          CREATE TABLE IF NOT EXISTS classes_local (
            class_token TEXT PRIMARY KEY,
            class_name TEXT UNIQUE NOT NULL,
            year_group TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          );

          -- Attendance table
          CREATE TABLE IF NOT EXISTS attendance_local (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_token TEXT NOT NULL,
            att_date DATE NOT NULL,
            period TEXT,
            status TEXT CHECK (status IN ('present','absent','late')) NOT NULL,
            reason_code TEXT,
            marked_by TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (student_token) REFERENCES students_local (student_token),
            UNIQUE(student_token, att_date, period)
          );

          -- Outbox for sync operations
          CREATE TABLE IF NOT EXISTS outbox (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            type TEXT CHECK (type IN ('student','attendance','class')) NOT NULL,
            payload TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            attempts INTEGER DEFAULT 0,
            last_error TEXT,
            synced_at DATETIME
          );

          -- Metadata table
          CREATE TABLE IF NOT EXISTS metadata (
            key TEXT PRIMARY KEY,
            value TEXT,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          );

          -- Indexes for performance
          CREATE INDEX IF NOT EXISTS idx_students_class ON students_local(class_token);
          CREATE INDEX IF NOT EXISTS idx_students_status ON students_local(status);
          CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_local(att_date);
          CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance_local(student_token, att_date);
          CREATE INDEX IF NOT EXISTS idx_outbox_type_synced ON outbox(type, synced_at);

          -- Triggers for updated_at
          CREATE TRIGGER IF NOT EXISTS update_students_timestamp 
            AFTER UPDATE ON students_local
            FOR EACH ROW 
            BEGIN
              UPDATE students_local SET updated_at = CURRENT_TIMESTAMP WHERE student_token = NEW.student_token;
            END;

          CREATE TRIGGER IF NOT EXISTS update_metadata_timestamp 
            AFTER UPDATE ON metadata
            FOR EACH ROW 
            BEGIN
              UPDATE metadata SET updated_at = CURRENT_TIMESTAMP WHERE key = NEW.key;
            END;
        `;
        
        this.db.exec(schema, (err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
    });
  }

  /**
   * Close database connection
   */
  async closeDatabase() {
    if (this.db) {
      return new Promise((resolve) => {
        this.db.close((err) => {
          if (err) {
            console.error('Error closing database:', err);
          }
          resolve();
        });
      });
    }
  }

  /**
   * Generate deterministic student token
   */
  async generateStudentToken(localId) {
    if (!this.salt) {
      throw new Error('Salt not initialized');
    }
    
    const input = `${localId}:${this.salt}`;
    return crypto.createHash('sha256').update(input).digest('hex');
  }

  /**
   * Generate deterministic class token
   */
  async generateClassToken(className) {
    if (!this.salt) {
      throw new Error('Salt not initialized');
    }
    
    const input = `${className}:${this.salt}`;
    return crypto.createHash('sha256').update(input).digest('hex');
  }

  /**
   * Compute attributes hash for change detection
   */
  computeAttributesHash(record) {
    const attributes = {
      local_id: record.local_id,
      full_name: record.full_name,
      class_name: record.class_name,
      status: record.status,
      effective_from: record.effective_from,
      effective_to: record.effective_to
    };
    
    const sorted = Object.keys(attributes)
      .sort()
      .map(key => `${key}:${attributes[key] || ''}`)
      .join('|');
    
    return crypto.createHash('md5').update(sorted).digest('hex');
  }

  /**
   * Upsert student record
   */
  async upsertStudent(studentData) {
    const studentToken = await this.generateStudentToken(studentData.local_id);
    const classToken = await this.generateClassToken(studentData.class_name);
    const attributesHash = this.computeAttributesHash(studentData);

    return new Promise((resolve, reject) => {
      const sql = `
        INSERT OR REPLACE INTO students_local 
        (student_token, local_id, full_name, class_token, status, effective_from, effective_to, attributes_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      this.db.run(sql, [
        studentToken,
        studentData.local_id,
        studentData.full_name,
        classToken,
        studentData.status || 'active',
        studentData.effective_from,
        studentData.effective_to,
        attributesHash
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ studentToken, changes: this.changes });
        }
      });
    });
  }

  /**
   * Upsert class record
   */
  async upsertClass(classData) {
    const classToken = await this.generateClassToken(classData.class_name);

    return new Promise((resolve, reject) => {
      const sql = `
        INSERT OR IGNORE INTO classes_local 
        (class_token, class_name, year_group)
        VALUES (?, ?, ?)
      `;
      
      this.db.run(sql, [
        classToken,
        classData.class_name,
        classData.year_group
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ classToken, changes: this.changes });
        }
      });
    });
  }

  /**
   * Get statistics
   */
  async getStats() {
    return new Promise((resolve, reject) => {
      const queries = {
        students: "SELECT COUNT(*) as count FROM students_local",
        classes: "SELECT COUNT(*) as count FROM classes_local", 
        attendance: "SELECT COUNT(*) as count FROM attendance_local",
        activeStudents: "SELECT COUNT(*) as count FROM students_local WHERE status = 'active'",
        pendingSync: "SELECT COUNT(*) as count FROM outbox WHERE synced_at IS NULL"
      };

      const stats = {};
      let completed = 0;
      const total = Object.keys(queries).length;

      Object.entries(queries).forEach(([key, sql]) => {
        this.db.get(sql, (err, row) => {
          if (err) {
            reject(err);
            return;
          }
          
          stats[key] = row.count;
          completed++;
          
          if (completed === total) {
            resolve(stats);
          }
        });
      });
    });
  }

  /**
   * Health check
   */
  async healthCheck() {
    const health = {
      status: 'healthy',
      saltExists: await fs.pathExists(this.saltPath),
      dbExists: await fs.pathExists(this.dbPath),
      dbConnected: !!this.db
    };

    if (!health.saltExists || !health.dbExists || !health.dbConnected) {
      health.status = 'unhealthy';
    }

    return health;
  }

  /**
   * Get all students by class
   */
  async getStudentsByClass(className) {
    const classToken = await this.generateClassToken(className);
    
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT s.*, c.class_name 
        FROM students_local s
        JOIN classes_local c ON s.class_token = c.class_token
        WHERE s.class_token = ? AND s.status = 'active'
        ORDER BY s.full_name
      `;
      
      this.db.all(sql, [classToken], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Record attendance
   */
  async recordAttendance(attendanceData) {
    return new Promise((resolve, reject) => {
      const sql = `
        INSERT OR REPLACE INTO attendance_local 
        (student_token, att_date, period, status, reason_code, marked_by)
        VALUES (?, ?, ?, ?, ?, ?)
      `;
      
      this.db.run(sql, [
        attendanceData.student_token,
        attendanceData.att_date,
        attendanceData.period,
        attendanceData.status,
        attendanceData.reason_code,
        attendanceData.marked_by
      ], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ id: this.lastID, changes: this.changes });
        }
      });
    });
  }

  /**
   * Add item to outbox for sync
   */
  async addToOutbox(type, payload) {
    return new Promise((resolve, reject) => {
      const sql = `
        INSERT INTO outbox (type, payload)
        VALUES (?, ?)
      `;
      
      this.db.run(sql, [type, JSON.stringify(payload)], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ id: this.lastID });
        }
      });
    });
  }
}

module.exports = PrivacyEngine;
