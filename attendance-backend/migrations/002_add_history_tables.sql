-- Create history table for attendance records
CREATE TABLE IF NOT EXISTS attendance_records_history (
    id INTEGER,
    version TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id, version)
);

-- Create history table for students
CREATE TABLE IF NOT EXISTS students_history (
    id INTEGER,
    version TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id, version)
);

-- Create history table for classes
CREATE TABLE IF NOT EXISTS classes_history (
    id INTEGER,
    version TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id, version)
);

-- Add version column to main tables
ALTER TABLE attendance_records ADD COLUMN version TEXT;
ALTER TABLE students ADD COLUMN version TEXT;
ALTER TABLE classes ADD COLUMN version TEXT;

-- Add indexes for better performance
CREATE INDEX idx_attendance_history_version ON attendance_records_history(version);
CREATE INDEX idx_students_history_version ON students_history(version);
CREATE INDEX idx_classes_history_version ON classes_history(version);