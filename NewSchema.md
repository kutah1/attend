-- Supabase/Postgres schema for Attendance App

-- Enable pgcrypto for random UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Schools
CREATE TABLE IF NOT EXISTS schools (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text UNIQUE NOT NULL,
    name text NOT NULL,
    plan_code text NOT NULL DEFAULT 'FREE', -- FREE | PRO
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Classes (e.g., Form 1A, Form 2B)
CREATE TABLE IF NOT EXISTS classes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    name text NOT NULL,
    level text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Teachers
CREATE TABLE IF NOT EXISTS teachers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_code text UNIQUE NOT NULL,
    school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
    role text NOT NULL DEFAULT 'teacher', -- teacher | headteacher | admin
    email text,
    phone text,
    approved boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Students (PII stored in cloud for MVP)
CREATE TABLE IF NOT EXISTS students (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_code text UNIQUE NOT NULL,
    school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    class_id uuid REFERENCES classes(id),
    first_name text NOT NULL,
    last_name text,
    dob date,
    gender text,
    parent_phone text,
    active boolean DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Attendance
CREATE TABLE IF NOT EXISTS attendance (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    class_id uuid,
    student_code text NOT NULL,
    teacher_code text NOT NULL,
    date date NOT NULL,
    status text NOT NULL, -- PRESENT | ABSENT | LATE | EXCUSED
    note text,
    local_updated_at timestamptz,
    server_updated_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Plan Events / Billing
CREATE TABLE IF NOT EXISTS plan_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    plan_code text NOT NULL,
    processed boolean DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid,
    actor text, -- teacher_code | admin | system
    action text,
    details jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- CSV Exports
CREATE TABLE IF NOT EXISTS csv_exports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    class_id uuid,
    date_from date,
    date_to date,
    status text NOT NULL DEFAULT 'PENDING', -- PENDING | READY | FAILED
    file_path text,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Consents
CREATE TABLE IF NOT EXISTS consents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid REFERENCES schools(id),
    signed_by text,
    signed_by_role text,
    signed_at timestamptz,
    file_url text,
    created_at timestamptz DEFAULT now()
);

-- Gamification Leaderboards
CREATE TABLE IF NOT EXISTS gamification_leaderboards (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    leaderboard TEXT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Gamification Charts
CREATE TABLE IF NOT EXISTS gamification_charts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    chart_data TEXT,
    period TEXT DEFAULT 'month',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_attendance_school_date ON attendance (school_id, date);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance (student_code, date);
CREATE INDEX IF NOT EXISTS idx_students_school_class ON students (school_id, class_id);
CREATE INDEX IF NOT EXISTS idx_teachers_school ON teachers (school_id);
CREATE INDEX IF NOT EXISTS idx_gamification_charts_period ON gamification_charts(period);