-- =======================================================
-- UNIFIED LOCAL SQLITE SCHEMA (CLEAN VERSION)
-- Version: 20251024
-- =======================================================

PRAGMA foreign_keys=OFF;

-- =======================================================
-- 1. REFERENCE DATA & PII (Read-Only/Core User Data)
-- =======================================================

DROP TABLE IF EXISTS schools;
CREATE TABLE schools (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    plan_code TEXT NOT NULL DEFAULT 'FREE',
    is_deleted INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_schools_slug ON schools(slug);

DROP TABLE IF EXISTS classes;
CREATE TABLE classes (
    id TEXT PRIMARY KEY NOT NULL,
    school_id TEXT NOT NULL,
    name TEXT NOT NULL,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (school_id, name),
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_classes_school ON classes(school_id);

DROP TABLE IF EXISTS teachers_local;
CREATE TABLE teachers_local (
    id TEXT PRIMARY KEY NOT NULL,
    teacher_code TEXT UNIQUE NOT NULL,
    school_id TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'teacher',
    approved INTEGER NOT NULL DEFAULT 0,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    reset_token TEXT,
    reset_token_expires INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_teachers_school ON teachers_local(school_id);
CREATE INDEX IF NOT EXISTS idx_teachers_code ON teachers_local(teacher_code);

DROP TABLE IF EXISTS students_local;
CREATE TABLE students_local (
    id TEXT PRIMARY KEY NOT NULL,
    student_code TEXT UNIQUE NOT NULL,
    school_id TEXT NOT NULL,
    class_id TEXT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'enrolled',
    is_deleted INTEGER NOT NULL DEFAULT 0,
    enrolled_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_students_school ON students_local(school_id);
CREATE INDEX IF NOT EXISTS idx_students_code ON students_local(student_code);

-- =======================================================
-- 2. TRANSACTIONAL & SYNC BUFFERS
-- =======================================================

DROP TABLE IF EXISTS attendance;
CREATE TABLE attendance (
    id TEXT PRIMARY KEY NOT NULL,
    school_id TEXT NOT NULL,
    class_id TEXT,
    student_code TEXT NOT NULL,
    teacher_code TEXT NOT NULL,
    date TEXT NOT NULL,
    status TEXT NOT NULL,
    notes TEXT,
    local_updated_at TEXT NOT NULL,
    server_updated_at TEXT,
    approved_by TEXT,
    conflict_version INTEGER NOT NULL DEFAULT 0,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    UNIQUE(student_code, date, school_id),
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance(student_code, date);
CREATE INDEX IF NOT EXISTS idx_attendance_school ON attendance(school_id);

DROP TABLE IF EXISTS attendance_queue_local;
CREATE TABLE attendance_queue_local (
    id TEXT PRIMARY KEY NOT NULL,
    school_id TEXT NOT NULL,
    teacher_code TEXT NOT NULL,
    date TEXT NOT NULL,
    payload TEXT NOT NULL,
    is_synced INTEGER NOT NULL DEFAULT 0,
    sync_attempt_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_queue_school ON attendance_queue_local(school_id);
CREATE INDEX IF NOT EXISTS idx_queue_sync ON attendance_queue_local(is_synced);

-- ✅ FIXED: ensure entity_type column exists
DROP TABLE IF EXISTS audit_logs_local;
CREATE TABLE audit_logs_local (
    id TEXT PRIMARY KEY NOT NULL,
    school_id TEXT NOT NULL,
    entity_type TEXT NOT NULL,      -- <== FIXED column
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL,
    actor TEXT,
    details TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_local_entity ON audit_logs_local(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_local_school ON audit_logs_local(school_id);

-- =======================================================
-- 3. DOCUMENT MANAGEMENT
-- =======================================================

DROP TABLE IF EXISTS documents_local;
CREATE TABLE documents_local (
    id TEXT PRIMARY KEY NOT NULL,
    school_id TEXT NOT NULL,
    file_path TEXT UNIQUE NOT NULL,
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL,
    is_downloaded INTEGER NOT NULL DEFAULT 0,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

DROP TABLE IF EXISTS document_links_local;
CREATE TABLE document_links_local (
    id TEXT PRIMARY KEY NOT NULL,
    document_id TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (document_id, entity_id, entity_type),
    FOREIGN KEY (document_id) REFERENCES documents_local(id) ON DELETE CASCADE
);

DROP TABLE IF EXISTS import_staging_local;
CREATE TABLE import_staging_local (
    id TEXT PRIMARY KEY NOT NULL,
    school_id TEXT NOT NULL,
    upload_timestamp TEXT NOT NULL,
    data_type TEXT NOT NULL,
    raw_data_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    error_details TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_staging_school ON import_staging_local(school_id);
CREATE INDEX IF NOT EXISTS idx_staging_status ON import_staging_local(status);

-- =======================================================
-- 4. GAMIFICATION & METRICS
-- =======================================================

DROP TABLE IF EXISTS gamification_leaderboards;
CREATE TABLE gamification_leaderboards (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    leaderboard TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

DROP TABLE IF EXISTS gamification_charts;
CREATE TABLE gamification_charts (
    id TEXT PRIMARY KEY,
    class_id TEXT NOT NULL,
    chart_data TEXT,
    period TEXT DEFAULT 'month',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

DROP TABLE IF EXISTS sync_metrics;
CREATE TABLE sync_metrics (
    id TEXT PRIMARY KEY,
    sync_date TEXT NOT NULL,
    success_count INTEGER DEFAULT 0,
    failure_count INTEGER DEFAULT 0,
    duration_ms INTEGER,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sync_metrics_date ON sync_metrics(sync_date);

PRAGMA foreign_keys=ON;
