/**
 * Initial schema migration
 * Sets up core tables with proper constraints and indexes
 */

const migration = {
  version: 1,
  name: 'initial_schema',

  up: async (db) => {
    // Create students table
    await db.run(`
      CREATE TABLE IF NOT EXISTS students_local (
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
      )
    `);

    // Create classes table
    await db.run(`
      CREATE TABLE IF NOT EXISTS classes_local (
        class_token TEXT PRIMARY KEY,
        class_name TEXT NOT NULL UNIQUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create attendance table with foreign key constraints
    await db.run(`
      CREATE TABLE IF NOT EXISTS attendance_local (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_token TEXT NOT NULL,
        att_date DATE NOT NULL,
        period TEXT,
        status TEXT CHECK (status IN ('present','absent','late')) NOT NULL,
        reason_code TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (student_token) REFERENCES students_local(student_token) ON DELETE CASCADE,
        UNIQUE(student_token, att_date, period)
      )
    `);

    // Create outbox table for sync queue
    await db.run(`
      CREATE TABLE IF NOT EXISTS outbox (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT CHECK (type IN ('student','attendance','class')) NOT NULL,
        operation TEXT CHECK (operation IN ('insert','update','delete')) NOT NULL,
        payload TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        attempts INTEGER DEFAULT 0,
        last_error TEXT,
        last_attempt_at DATETIME,
        synced_at DATETIME
      )
    `);

    // Create sync metadata table
    await db.run(`
      CREATE TABLE IF NOT EXISTS sync_metadata (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_students_local_class ON students_local(class_token)',
      'CREATE INDEX IF NOT EXISTS idx_students_local_status ON students_local(status)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_local_date ON attendance_local(att_date DESC)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_local_student ON attendance_local(student_token, att_date DESC)',
      'CREATE INDEX IF NOT EXISTS idx_outbox_unsynced ON outbox(type, synced_at) WHERE synced_at IS NULL',
      'CREATE INDEX IF NOT EXISTS idx_outbox_retry ON outbox(attempts, last_attempt_at) WHERE synced_at IS NULL'
    ];

    for (const index of indexes) {
      await db.run(index);
    }

    // Create triggers
    await db.run(`
      CREATE TRIGGER IF NOT EXISTS update_students_timestamp 
      AFTER UPDATE ON students_local
      BEGIN
        UPDATE students_local SET updated_at = CURRENT_TIMESTAMP 
        WHERE student_token = NEW.student_token;
      END
    `);

    await db.run(`
      CREATE TRIGGER IF NOT EXISTS update_sync_metadata_timestamp 
      AFTER UPDATE ON sync_metadata
      BEGIN
        UPDATE sync_metadata SET updated_at = CURRENT_TIMESTAMP 
        WHERE key = NEW.key;
      END
    `);

    // Add cascade trigger for student deletion
    await db.run(`
      CREATE TRIGGER IF NOT EXISTS cascade_student_deletion
      AFTER DELETE ON students_local
      BEGIN
        DELETE FROM attendance_local WHERE student_token = OLD.student_token;
        INSERT INTO outbox (type, operation, payload)
        VALUES ('student', 'delete', json_object('student_token', OLD.student_token));
      END
    `);
  },

  down: async (db) => {
    // Drop triggers first
    const triggers = [
      'update_students_timestamp',
      'update_sync_metadata_timestamp',
      'cascade_student_deletion'
    ];

    for (const trigger of triggers) {
      await db.run(`DROP TRIGGER IF EXISTS ${trigger}`);
    }

    // Drop tables in reverse order of dependencies
    const tables = [
      'outbox',
      'attendance_local',
      'students_local',
      'classes_local',
      'sync_metadata'
    ];

    for (const table of tables) {
      await db.run(`DROP TABLE IF EXISTS ${table}`);
    }
  }
};

module.exports = migration;