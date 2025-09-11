const crypto = require('crypto');
const path = require('path');
const fs = require('fs-extra');
const sqlite3 = require('sqlite3').verbose();
const { encrypt, decrypt } = require('./crypto');
const { promisify } = require('util');

/**
 * Privacy Engine - Core tokenization and local storage system
 * Handles per-school salt generation, deterministic tokenization,
 * and local SQLite database management for PII protection
 */
class PrivacyEngine {
  constructor(dataDir = './data') {
    this.fs = fs; // Expose fs for manager
    this.dataDir = dataDir;
    this.saltPath = path.join(dataDir, 'salt.txt');
    this.dbPath = path.join(dataDir, 'local.db');
    this.encryptedDbPath = path.join(dataDir, 'local.db.encrypted');
    this.salt = null;
    this.db = null;
    this.isLocked = true;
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

    // Check if the database exists in any form
    const unencryptedDbExists = await fs.pathExists(this.dbPath);
    const encryptedDbExists = await fs.pathExists(this.encryptedDbPath);

    if (!unencryptedDbExists && !encryptedDbExists) {
        // This is a true first run. The database needs to be created and encrypted.
        this.isLocked = true; // Will be handled by NEEDS_INITIAL_SETUP state in manager
    } else if (unencryptedDbExists && !encryptedDbExists) {
        // Legacy unencrypted database exists. It must be migrated.
        this.isLocked = true; // Will be handled by NEEDS_MIGRATION state in manager
    } else {
        // Encrypted database exists. This is the normal state.
        this.isLocked = true;
    }
  }

  /**
   * Migrates an existing unencrypted database to an encrypted one.
   * @param {string} password - The password to encrypt the database with.
   */
  async migrateToEncrypted(password) {
    const unencryptedDbExists = await fs.pathExists(this.dbPath);
    if (!unencryptedDbExists) {
        throw new Error('Unencrypted database not found for migration.');
    }

    // 1. Initialize the engine with the existing unencrypted database
    await this.initializeDatabase();

    // 2. Lock it, which serializes, encrypts, and saves it to disk
    await this.lock(password);

    // 3. The unencrypted file is removed by the lock() function.
    this.isLocked = true;
  }

  /**
   * Creates the very first database, and immediately encrypts it.
   * This should only be called on a completely new setup.
   * @param {string} password - The initial password for the database.
   */
  async initializeAndEncryptFirstDatabase(password) {
    const unencryptedDbExists = await fs.pathExists(this.dbPath);
    const encryptedDbExists = await fs.pathExists(this.encryptedDbPath);

    if (unencryptedDbExists || encryptedDbExists) {
        throw new Error('Database already exists. This function is for initial setup only.');
    }

    // 1. Create a temporary in-memory database
    await this.initializeDatabase();
    
    // 2. Immediately lock it, which serializes, encrypts, and saves it to disk
    await this.lock(password);

    // 3. The engine is now in a clean, locked state.
    this.isLocked = true;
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
    if (await fs.pathExists(this.encryptedDbPath)) {
        await fs.remove(this.encryptedDbPath);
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
  async initializeDatabase(dbBuffer = null) {
    return new Promise((resolve, reject) => {
      // Use in-memory database if a buffer is provided (for decryption)
      const dbPath = dbBuffer ? ':memory:' : this.dbPath;

      this.db = new sqlite3.Database(dbPath, (err) => {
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
            // If a buffer is provided, it means we are loading a decrypted database.
            // The `deserialize` method is the correct and secure way to do this,
            // as it loads the database directly into the in-memory instance
            // without writing an unencrypted file to disk.
            if (dbBuffer) {
              this.db.deserialize(dbBuffer, (err) => {
                if (err) {
                  reject(new Error('Failed to deserialize database from buffer: ' + err.message));
                } else {
                  resolve();
                }
              });
            } else {
              resolve();
            }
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
          this.db = null;
          resolve();
        });
      });
    }
  }

  /**
   * Encrypts the database and locks the engine.
   * @param {string} password - The password to encrypt the database with.
   */
  async lock(password) {
    if (!this.db) {
        throw new Error('Database not initialized. Cannot lock.');
    }

    const dbBuffer = await new Promise((resolve, reject) => {
        this.db.serialize((err) => {
            if (err) reject(err);
            else resolve(this.db.serialize());
        });
    });

    const encryptedData = await encrypt(dbBuffer, password);
    
    // Atomically write the encrypted database file
    const tempPath = this.encryptedDbPath + '.tmp';
    await fs.writeFile(tempPath, encryptedData);
    await fs.rename(tempPath, this.encryptedDbPath);
    
    await this.closeDatabase();
    this.isLocked = true;

    // Securely remove the unencrypted database if it exists
    if (await fs.pathExists(this.dbPath)) {
        await fs.remove(this.dbPath);
    }
  }

    /**
   * Decrypts the database and unlocks the engine.
   * @param {string} password - The password to decrypt the database with.
   */
  async unlock(password) {
    if (!this.isLocked) {
        return; // Already unlocked
    }

    if (!await fs.pathExists(this.encryptedDbPath)) {
        throw new Error('Encrypted database not found.');
    }

    const encryptedData = await fs.readFile(this.encryptedDbPath);
    try {
        const dbBuffer = await decrypt(encryptedData, password);
        await this.initializeDatabase(dbBuffer);
        this.isLocked = false;
    } catch (error) {
        console.error("Decryption failed:", error);
        throw new Error('Invalid password or corrupted data.');
    }
  }

  /**
   * Promisified version of db.all
   */
  getAllStudentsRaw() {
    return new Promise((resolve, reject) => {
      this.db.all('SELECT local_id, status FROM students_local', (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  /**
   * Deactivate a list of students by their local_id
   */
  deactivateStudents(localIds) {
    return new Promise((resolve, reject) => {
      if (!localIds || localIds.length === 0) {
        return resolve({ changes: 0 });
      }
      const placeholders = localIds.map(() => '?').join(',');
      const sql = `UPDATE students_local SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE local_id IN (${placeholders})`;
      
      this.db.run(sql, localIds, function(err) {
        if (err) reject(err);
        else resolve({ changes: this.changes });
      });
    });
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

    const existing = await new Promise((resolve, reject) => {
      this.db.get('SELECT student_token FROM students_local WHERE local_id = ?', [studentData.local_id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    return new Promise((resolve, reject) => {
      const sql = existing
        ? `UPDATE students_local SET full_name = ?, class_token = ?, status = ?, effective_from = ?, effective_to = ?, attributes_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE student_token = ?`
        : `INSERT INTO students_local (full_name, class_token, status, effective_from, effective_to, attributes_hash, student_token, local_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

      const params = existing
        ? [
            studentData.full_name,
            classToken,
            studentData.status || 'active',
            studentData.effective_from,
            studentData.effective_to,
            attributesHash,
            studentToken
          ]
        : [
            studentData.full_name,
            classToken,
            studentData.status || 'active',
            studentData.effective_from,
            studentData.effective_to,
            attributesHash,
            studentToken,
            studentData.local_id
          ];
      
      this.db.run(sql, params, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ studentToken, changes: this.changes, isNew: !existing });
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
   * Get attendance records by date
   */
  async getAttendanceByDate(date) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          s.local_id as student_id,
          s.full_name as student_name,
          a.status,
          a.att_date as date,
          a.period,
          a.reason_code
        FROM attendance_local a
        JOIN students_local s ON a.student_token = s.student_token
        WHERE a.att_date = ?
        ORDER BY s.full_name, a.period
      `;
      
      this.db.all(sql, [date], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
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
