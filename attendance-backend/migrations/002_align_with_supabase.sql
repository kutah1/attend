-- Add schools table to mirror Supabase schema
CREATE TABLE IF NOT EXISTS schools_local (
    school_id TEXT PRIMARY KEY,
    school_name TEXT NOT NULL,
    region TEXT,
    is_legit_customer INTEGER NOT NULL DEFAULT 0,
    trial_expires_at TEXT,
    status_reason TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Recreate students_local table with composite primary key and school relationship
DROP TABLE IF EXISTS students_local_temp;
CREATE TABLE students_local_temp (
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
);

-- Migrate existing student data (requires school_id to be determined)
INSERT INTO students_local_temp 
    (school_id, student_token, local_id, full_name, class_token, status, 
     effective_from, effective_to, attributes_hash, created_at, updated_at)
SELECT 
    (SELECT school_id FROM schools_local LIMIT 1), -- Default school_id
    student_token, local_id, full_name, class_token, status,
    effective_from, effective_to, attributes_hash, created_at, updated_at
FROM students_local;

-- Drop old table and rename new one
DROP TABLE students_local;
ALTER TABLE students_local_temp RENAME TO students_local;

-- Add missing indexes
CREATE INDEX IF NOT EXISTS idx_students_school ON students_local(school_id);
CREATE INDEX IF NOT EXISTS idx_students_token ON students_local(student_token);
CREATE INDEX IF NOT EXISTS idx_students_class ON students_local(class_token);
CREATE INDEX IF NOT EXISTS idx_students_status ON students_local(status);
CREATE INDEX IF NOT EXISTS idx_students_effective ON students_local(effective_from, effective_to);

-- Update attendance table to include school_id and constraints
DROP TABLE IF EXISTS attendance_local_temp;
CREATE TABLE attendance_local_temp (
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
);

-- Migrate existing attendance data
INSERT INTO attendance_local_temp 
    (school_id, student_token, att_date, period, status, reason_code, created_at)
SELECT 
    (SELECT school_id FROM schools_local LIMIT 1), -- Default school_id
    student_token, att_date, period, status, reason_code, created_at
FROM attendance_local;

-- Drop old table and rename new one
DROP TABLE attendance_local;
ALTER TABLE attendance_local_temp RENAME TO attendance_local;

-- Add missing indexes for attendance
CREATE INDEX IF NOT EXISTS idx_attendance_school ON attendance_local(school_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance_local(student_token);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_local(att_date);
CREATE INDEX IF NOT EXISTS idx_attendance_status ON attendance_local(status);

-- Add keys_local table to mirror Supabase keys_issued
CREATE TABLE IF NOT EXISTS keys_local (
    key_id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    hash_digest TEXT NOT NULL,
    issued_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT,
    CONSTRAINT fk_keys_school FOREIGN KEY (school_id) 
        REFERENCES schools_local(school_id) ON DELETE CASCADE
);

-- Add indexes for keys
CREATE INDEX IF NOT EXISTS idx_keys_school ON keys_local(school_id);
CREATE INDEX IF NOT EXISTS idx_keys_expires ON keys_local(expires_at);

-- Update outbox table to include key operations
ALTER TABLE outbox ADD COLUMN IF NOT EXISTS type TEXT CHECK (type IN ('student', 'attendance', 'class', 'key'));

-- Add trial expiration check trigger
CREATE TRIGGER IF NOT EXISTS check_school_trial
BEFORE INSERT ON attendance_local
WHEN EXISTS (
    SELECT 1 FROM schools_local 
    WHERE school_id = NEW.school_id
    AND is_legit_customer = 0
    AND (trial_expires_at IS NULL OR datetime(trial_expires_at) < datetime('now'))
)
BEGIN
    SELECT RAISE(ROLLBACK, 'School trial has expired');
END;