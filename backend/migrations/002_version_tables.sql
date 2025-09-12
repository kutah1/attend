-- Add version control tables and columns

-- Add version columns to existing tables
ALTER TABLE students ADD COLUMN IF NOT EXISTS version TEXT;
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS version TEXT;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS version TEXT;
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS version TEXT;

-- Create version history tables
CREATE TABLE IF NOT EXISTS students_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_id INTEGER NOT NULL,
    version TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (record_id) REFERENCES students(id)
);

CREATE TABLE IF NOT EXISTS teachers_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_id INTEGER NOT NULL,
    version TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (record_id) REFERENCES teachers(id)
);

CREATE TABLE IF NOT EXISTS classes_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_id INTEGER NOT NULL,
    version TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (record_id) REFERENCES classes(id)
);

CREATE TABLE IF NOT EXISTS attendance_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_id INTEGER NOT NULL,
    version TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (record_id) REFERENCES attendance(id)
);

-- Create indexes for faster version lookups
CREATE INDEX IF NOT EXISTS idx_students_version ON students(version);
CREATE INDEX IF NOT EXISTS idx_teachers_version ON teachers(version);
CREATE INDEX IF NOT EXISTS idx_classes_version ON classes(version);
CREATE INDEX IF NOT EXISTS idx_attendance_version ON attendance(version);

CREATE INDEX IF NOT EXISTS idx_students_history_record ON students_history(record_id);
CREATE INDEX IF NOT EXISTS idx_teachers_history_record ON teachers_history(record_id);
CREATE INDEX IF NOT EXISTS idx_classes_history_record ON classes_history(record_id);
CREATE INDEX IF NOT EXISTS idx_attendance_history_record ON attendance_history(record_id);

-- Add version columns to sync tracking
ALTER TABLE sync_tracking ADD COLUMN IF NOT EXISTS last_version TEXT;