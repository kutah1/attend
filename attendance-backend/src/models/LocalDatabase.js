const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const SafeDatabaseOperations = require('./SafeDatabaseOperations');
const AuditLogService = require('../services/AuditLogService');
const ConflictResolutionService = require('../services/ConflictResolutionService');

/**
 * Local SQLite database manager for privacy-preserving storage
 * Handles PII data locally while preparing anonymized data for cloud sync
 */
class LocalDatabase {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
    this.safeOps = null;
    this.auditLog = null;
    this.conflictResolver = null;
  }

  /**
   * Initialize database connection and run migrations
   */
  async initialize() {
    const MigrationManager = require('./migrations/migrationManager');
    const migrations = [
      require('./migrations/001_initial_schema'),
      require('./migrations/002_align_with_supabase')
    ];

    return new Promise(async (resolve, reject) => {
      try {
        // Ensure directory exists
        const dbDir = path.dirname(this.dbPath);
        if (!fs.existsSync(dbDir)) {
          fs.mkdirSync(dbDir, { recursive: true });
        }

        // Initialize database connection
        this.db = new sqlite3.Database(this.dbPath, async (err) => {
          await this.auditLog.logDatabaseOperation('connection', { path: this.dbPath });
          if (err) {
            console.error('❌ Error opening database:', err.message);
            await this.auditLog.logError('connection', err, { path: this.dbPath });
            reject(err);
            return;
          }
          await this.auditLog.logDatabaseResult('connection', { status: 'connected', path: this.dbPath });

          try {
            console.log('✓ Connected to local SQLite database:', this.dbPath);

            // Enable WAL mode for better concurrency
            await this.run('PRAGMA journal_mode = WAL');
            await this.run('PRAGMA foreign_keys = ON');

            // Initialize migration manager
            this.migrationManager = new MigrationManager(this);
            await this.migrationManager.initialize();

            // Validate and apply migrations
            await this.migrationManager.validateMigrations(migrations);
            await this.migrationManager.applyMigrations(migrations);

            // Get current schema version
            const version = await this.migrationManager.getCurrentVersion();
            console.log(`✓ Database schema at version ${version}`);

    // Initialize safe database operations
    this.safeOps = new SafeDatabaseOperations(this);

    // Initialize audit logging
    this.auditLog = new AuditLogService(this);
    await this.auditLog.initialize();

    // Initialize conflict resolution service
    this.conflictResolver = new ConflictResolutionService(this);
    await this.setupVersionTables();            // Initialize conflict resolution
            this.conflictResolver = new ConflictResolutionService(this);

            resolve();
          } catch (error) {
            console.error('❌ Database initialization failed:', error);
            reject(error);
          }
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
      // Schools local table - mirrors Supabase schools table
      `CREATE TABLE IF NOT EXISTS schools_local (
        school_id TEXT PRIMARY KEY,
        school_name TEXT NOT NULL,
        region TEXT,
        is_legit_customer INTEGER NOT NULL DEFAULT 0,
        trial_expires_at TEXT,
        status_reason TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,

      // Students local table - mirrors Supabase students_cloud with local PII fields
      `CREATE TABLE IF NOT EXISTS students_local (
        school_id TEXT NOT NULL,
        student_token TEXT NOT NULL,
        local_id TEXT NOT NULL,
        full_name TEXT NOT NULL,
        class_token TEXT,
        status TEXT NOT NULL CHECK (status IN ('active', 'inactive')),
        effective_from DATE NOT NULL,
        effective_to DATE,
        attributes_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT students_local_pkey PRIMARY KEY (school_id, student_token),
        CONSTRAINT fk_students_school FOREIGN KEY (school_id) 
          REFERENCES schools_local(school_id) ON DELETE CASCADE
      )`,

      // Classes local table
      `CREATE TABLE IF NOT EXISTS classes_local (
        class_token TEXT PRIMARY KEY,
        class_name TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,

      // Attendance local table - mirrors Supabase attendance_cloud
      `CREATE TABLE IF NOT EXISTS attendance_local (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        school_id TEXT NOT NULL,
        student_token TEXT NOT NULL,
        att_date DATE NOT NULL,
        period TEXT,
        status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late')),
        reason_code TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT fk_attendance_student FOREIGN KEY (school_id, student_token) 
          REFERENCES students_local(school_id, student_token) ON DELETE CASCADE,
        CONSTRAINT fk_attendance_school FOREIGN KEY (school_id) 
          REFERENCES schools_local(school_id) ON DELETE CASCADE,
        CONSTRAINT unique_attendance UNIQUE(student_token, att_date, period)
      )`,

      // Keys local table - mirrors Supabase keys_issued
      `CREATE TABLE IF NOT EXISTS keys_local (
        key_id TEXT PRIMARY KEY,
        school_id TEXT NOT NULL,
        hash_digest TEXT NOT NULL,
        issued_at TEXT NOT NULL DEFAULT (datetime('now')),
        expires_at TEXT,
        CONSTRAINT fk_keys_school FOREIGN KEY (school_id) 
          REFERENCES schools_local(school_id) ON DELETE CASCADE
      )`,

      // Outbox table for sync queue
      `CREATE TABLE IF NOT EXISTS outbox (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT CHECK (type IN ('student', 'attendance', 'class', 'key')) NOT NULL,
        operation TEXT CHECK (operation IN ('insert', 'update', 'delete')) NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        attempts INTEGER DEFAULT 0,
        last_error TEXT,
        last_attempt_at TEXT,
        synced_at TEXT
      )`,

      // Sync metadata table
      `CREATE TABLE IF NOT EXISTS sync_metadata (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    ];

    const indexQueries = [
      // Students indexes
      'CREATE INDEX IF NOT EXISTS idx_students_school ON students_local(school_id)',
      'CREATE INDEX IF NOT EXISTS idx_students_token ON students_local(student_token)',
      'CREATE INDEX IF NOT EXISTS idx_students_class ON students_local(class_token)',
      'CREATE INDEX IF NOT EXISTS idx_students_status ON students_local(status)',
      'CREATE INDEX IF NOT EXISTS idx_students_effective ON students_local(effective_from, effective_to)',

      // Attendance indexes
      'CREATE INDEX IF NOT EXISTS idx_attendance_school ON attendance_local(school_id)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance_local(student_token)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_local(att_date)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_status ON attendance_local(status)',

      // Keys indexes
      'CREATE INDEX IF NOT EXISTS idx_keys_school ON keys_local(school_id)',
      'CREATE INDEX IF NOT EXISTS idx_keys_expires ON keys_local(expires_at)',

      // Sync indexes
      'CREATE INDEX IF NOT EXISTS idx_outbox_unsynced ON outbox(type, synced_at) WHERE synced_at IS NULL',
      'CREATE INDEX IF NOT EXISTS idx_outbox_retry ON outbox(attempts, last_attempt_at) WHERE synced_at IS NULL'
    ];

    const triggerQueries = [
      // Update timestamp trigger for students
      `CREATE TRIGGER IF NOT EXISTS update_students_timestamp 
       AFTER UPDATE ON students_local
       BEGIN
         UPDATE students_local 
         SET updated_at = datetime('now')
         WHERE school_id = NEW.school_id AND student_token = NEW.student_token;
       END`,

      // Update sync metadata timestamp
      `CREATE TRIGGER IF NOT EXISTS update_sync_metadata_timestamp 
       AFTER UPDATE ON sync_metadata
       BEGIN
         UPDATE sync_metadata 
         SET updated_at = datetime('now')
         WHERE key = NEW.key;
       END`,

      // Enforce trial expiration
      `CREATE TRIGGER IF NOT EXISTS check_school_trial
       BEFORE INSERT ON attendance_local
       WHEN EXISTS (
         SELECT 1 FROM schools_local 
         WHERE school_id = NEW.school_id
         AND is_legit_customer = 0
         AND (trial_expires_at IS NULL OR datetime(trial_expires_at) < datetime('now'))
       )
       BEGIN
         SELECT RAISE(ROLLBACK, 'School trial has expired');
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
    return new Promise(async (resolve, reject) => {
      try {
        await this.auditLog.logDatabaseOperation('run', { sql, params });
        this.db.run(sql, params, async function(err) {
          if (err) {
            console.error('❌ Database error:', err.message);
            console.error('Query:', sql);
            await this.auditLog.logError('run', err, { sql, params });
            reject(err);
          } else {
            const result = { id: this.lastID, changes: this.changes };
            await this.auditLog.logDatabaseResult('run', result);
            resolve(result);
          }
        }.bind(this));
      } catch (error) {
        await this.auditLog.logError('run', error, { sql, params });
        reject(error);
      }
    });
  }

  /**
   * Get a single row
   */
  async get(sql, params = []) {
    return new Promise(async (resolve, reject) => {
      try {
        await this.auditLog.logDatabaseOperation('get', { sql, params });
        this.db.get(sql, params, async (err, row) => {
          if (err) {
            console.error('❌ Database error:', err.message);
            await this.auditLog.logError('get', err, { sql, params });
            reject(err);
          } else {
            await this.auditLog.logDatabaseResult('get', { row });
            resolve(row);
          }
        });
      } catch (error) {
        await this.auditLog.logError('get', error, { sql, params });
        reject(error);
      }
    });
  }

  /**
   * Get all rows matching query
   */
  async all(sql, params = []) {
    return new Promise(async (resolve, reject) => {
      try {
        await this.auditLog.logDatabaseOperation('all', { sql, params });
        this.db.all(sql, params, async (err, rows) => {
          if (err) {
            console.error('❌ Database error:', err.message);
            await this.auditLog.logError('all', err, { sql, params });
            reject(err);
          } else {
            await this.auditLog.logDatabaseResult('all', { rowCount: rows.length });
            resolve(rows);
          }
        });
      } catch (error) {
        await this.auditLog.logError('all', error, { sql, params });
        reject(error);
      }
    });
  }

  /**
   * Begin transaction
   */
  async beginTransaction() {
    try {
      await this.auditLog.logDatabaseOperation('transaction', { type: 'begin' });
      await this.run('BEGIN TRANSACTION');
      await this.auditLog.logDatabaseResult('transaction', { type: 'begin', status: 'success' });
    } catch (error) {
      await this.auditLog.logError('transaction', error, { type: 'begin' });
      throw error;
    }
  }

  /**
   * Commit transaction
   */
  async commitTransaction() {
    try {
      await this.auditLog.logDatabaseOperation('transaction', { type: 'commit' });
      await this.run('COMMIT');
      await this.auditLog.logDatabaseResult('transaction', { type: 'commit', status: 'success' });
    } catch (error) {
      await this.auditLog.logError('transaction', error, { type: 'commit' });
      throw error;
    }
  }

  /**
   * Rollback transaction
   */
  async rollbackTransaction() {
    try {
      await this.auditLog.logDatabaseOperation('transaction', { type: 'rollback' });
      await this.run('ROLLBACK');
      await this.auditLog.logDatabaseResult('transaction', { type: 'rollback', status: 'success' });
    } catch (error) {
      await this.auditLog.logError('transaction', error, { type: 'rollback' });
      throw error;
    }
  }

  /**
   * Close database connection
   */
  async close() {
    return new Promise(async (resolve, reject) => {
      if (this.db) {
        try {
          await this.auditLog.logDatabaseOperation('close', { path: this.dbPath });
          this.db.close(async (err) => {
            if (err) {
              console.error('❌ Error closing database:', err.message);
              await this.auditLog.logError('close', err, { path: this.dbPath });
              reject(err);
            } else {
              console.log('✓ Database connection closed');
              await this.auditLog.logDatabaseResult('close', { status: 'success', path: this.dbPath });
              resolve();
            }
          });
        } catch (error) {
          await this.auditLog.logError('close', error, { path: this.dbPath });
          reject(error);
        }
      } else {
        resolve();
      }
    });
  }

  async setupVersionTables() {
    const tables = ['attendance', 'students', 'teachers', 'classes'];
    for (const table of tables) {
      await this.run(`
        CREATE TABLE IF NOT EXISTS ${table}_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          record_id INTEGER NOT NULL,
          version TEXT NOT NULL,
          data TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (record_id) REFERENCES ${table}(id)
        )
      `);
      
      // Add version column to main tables if not exists
      await this.run(`
        ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS version TEXT
      `);
    }
    await this.auditLog.logDatabaseOperation('setup', { action: 'version_tables_created' });
  }

  async updateWithVersion(table, id, data, clientVersion) {
    const hasConflict = await this.conflictResolver.checkForConflicts(table, id, clientVersion);
    
    if (hasConflict) {
      const currentRecord = await this.get(`SELECT * FROM ${table} WHERE id = ?`, [id]);
      return await this.conflictResolver.resolveConflict(
        table,
        id,
        clientVersion,
        currentRecord.version,
        data,
        JSON.parse(currentRecord.data)
      );
    }

    const newVersion = await this.conflictResolver.generateVersion();
    await this.run(
      `UPDATE ${table} SET data = ?, version = ? WHERE id = ?`,
      [JSON.stringify(data), newVersion, id]
    );
    
    await this.conflictResolver.saveVersion(table, id, newVersion, data);
    return { version: newVersion, data, resolved: false };
  }

  async getWithVersion(table, id) {
    const record = await this.get(
      `SELECT id, data, version FROM ${table} WHERE id = ?`,
      [id]
    );
    if (!record) return null;
    
    return {
      id: record.id,
      data: JSON.parse(record.data),
      version: record.version
    };
  }

  async getVersionHistory(table, id) {
    return await this.conflictResolver.getVersionHistory(table, id);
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
   * Comprehensive health check and maintenance
   */
  async healthCheck() {
    try {
      // Basic connectivity test
      await this.get('SELECT 1 as test');

      // Check foreign key constraints
      const violations = await this.all(`
        SELECT 'attendance_local' as table_name,
               student_token,
               COUNT(*) as violation_count
        FROM attendance_local a
        WHERE NOT EXISTS (
          SELECT 1 FROM students_local s
          WHERE s.student_token = a.student_token
        )
        GROUP BY student_token
      `);

      if (violations.length > 0) {
        return {
          status: 'warning',
          dbPath: this.dbPath,
          violations,
          message: 'Foreign key violations detected'
        };
      }

      // Check for database corruption
      await this.run('PRAGMA integrity_check');

      // Get database stats
      const stats = await this.getDatabaseStats();

      // Check disk space
      const { size, freeSpace } = await this.checkDiskSpace();

      // WAL file size check
      const walSize = await this.getWALSize();
      if (walSize > 50 * 1024 * 1024) { // 50MB
        await this.checkpointWAL();
      }

      return {
        status: 'healthy',
        dbPath: this.dbPath,
        stats,
        size,
        freeSpace,
        walSize
      };

    } catch (error) {
      return {
        status: 'error',
        error: error.message,
        dbPath: this.dbPath
      };
    }
  }

  /**
   * Get detailed database statistics
   */
  async getDatabaseStats() {
    const stats = {};

    // Table sizes and row counts
    const tables = await this.all(`
      SELECT name FROM sqlite_master
      WHERE type='table' AND name NOT LIKE 'sqlite_%'
    `);

    for (const { name } of tables) {
      const { count } = await this.get(`SELECT COUNT(*) as count FROM ${name}`);
      stats[name] = { rows: count };
    }

    // Index statistics
    const indexes = await this.all(`
      SELECT name, tbl_name
      FROM sqlite_master
      WHERE type='index' AND name NOT LIKE 'sqlite_%'
    `);

    stats.indexes = indexes.map(idx => ({
      name: idx.name,
      table: idx.tbl_name
    }));

    // Get schema version
    const version = await this.migrationManager.getCurrentVersion();
    stats.schemaVersion = version;

    return stats;
  }

  /**
   * Check and maintain database size
   */
  async checkDiskSpace() {
    const fs = require('fs').promises;
    const stat = await fs.stat(this.dbPath);
    const size = stat.size;

    // Get free space (platform dependent)
    let freeSpace;
    try {
      const { default: checkDiskSpace } = await import('check-disk-space');
      const diskSpace = await checkDiskSpace(this.dbPath);
      freeSpace = diskSpace.free;
    } catch {
      freeSpace = null;
    }

    return { size, freeSpace };
  }

  /**
   * Get WAL file size
   */
  async getWALSize() {
    const fs = require('fs').promises;
    try {
      const stat = await fs.stat(this.dbPath + '-wal');
      return stat.size;
    } catch {
      return 0;
    }
  }

  /**
   * Checkpoint WAL file
   */
  async checkpointWAL() {
    await this.run('PRAGMA wal_checkpoint(TRUNCATE)');
  }

  /**
   * Optimize database
   */
  async optimize() {
    await this.beginTransaction();
    
    try {
      // Clean up orphaned records
      await this.run(`
        DELETE FROM attendance_local
        WHERE student_token NOT IN (
          SELECT student_token FROM students_local
        )
      `);

      // Reindex
      await this.run('REINDEX');

      // Vacuum to reclaim space and defragment
      await this.run('VACUUM');

      await this.commitTransaction();
      
      return { status: 'optimized' };
    } catch (error) {
      await this.rollbackTransaction();
      throw error;
    }
  }

  /**
   * Update a record with conflict detection and resolution
   * @param {string} table - Table name
   * @param {number} id - Record ID
   * @param {Object} changes - Changes to apply
   * @param {string} baseVersion - Base version hash
   */
  async updateWithConflictCheck(table, id, changes, baseVersion) {
    await this.beginTransaction();

    try {
      const result = await this.conflictResolver.updateWithConflictResolution(
        table,
        id,
        changes,
        baseVersion
      );

      await this.commitTransaction();
      return result;
    } catch (error) {
      await this.rollbackTransaction();
      throw error;
    }
  }

  /**
   * Get the current version of a record
   * @param {string} table - Table name
   * @param {number} id - Record ID
   */
  async getCurrentVersion(table, id) {
    const record = await this.get(`SELECT * FROM ${table} WHERE id = ?`, [id]);
    if (!record) {
      return null;
    }
    return this.conflictResolver.generateVersion(record);
  }

  /**
   * Get version history for a record
   * @param {string} table - Table name
   * @param {number} id - Record ID
   */
  async getVersionHistory(table, id) {
    return this.all(
      `SELECT version, data, created_at
       FROM ${table}_history
       WHERE id = ?
       ORDER BY created_at DESC`,
      [id]
    );
  }
}

module.exports = LocalDatabase;
