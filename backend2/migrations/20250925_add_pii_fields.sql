-- TEACHERS (LOCAL PII)
CREATE TABLE IF NOT EXISTS teachers_local (
    id TEXT PRIMARY KEY NOT NULL, teacher_code TEXT UNIQUE NOT NULL, school_id TEXT NOT NULL,
    first_name TEXT NOT NULL, last_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'teacher', approved BOOLEAN NOT NULL DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

-- STUDENTS (LOCAL PII)
CREATE TABLE IF NOT EXISTS students_local (
    id TEXT PRIMARY KEY NOT NULL, student_code TEXT UNIQUE NOT NULL, school_id TEXT NOT NULL,
    class_id TEXT, first_name TEXT NOT NULL, last_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'enrolled',
    is_deleted BOOLEAN NOT NULL DEFAULT 0, enrolled_at TEXT,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL
);