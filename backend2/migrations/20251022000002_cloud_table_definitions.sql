-- 20251022000002_cloud_table_definitions.sql
-- 2. TABLE DEFINITIONS (SQLite Compatible)

-- SCHOOLS
CREATE TABLE IF NOT EXISTS public.schools (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text UNIQUE NOT NULL, name text NOT NULL,
    plan_code text NOT NULL DEFAULT 'FREE'::text, is_deleted boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_schools_slug ON public.schools(slug);

-- CLASSES
CREATE TABLE IF NOT EXISTS public.classes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    name text NOT NULL, grade text, section text, room text, schedule text,
    is_deleted boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (school_id, name)
);
CREATE INDEX IF NOT EXISTS idx_classes_school ON public.classes(school_id);

-- TEACHERS (cloud record)
CREATE TABLE IF NOT EXISTS public.teachers_cloud (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), teacher_code text UNIQUE NOT NULL,
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    user_id uuid REFERENCES auth.users(id) UNIQUE,
    role text NOT NULL DEFAULT 'teacher'::text, approved boolean NOT NULL DEFAULT false,
    department text, is_deleted boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_teachers_school ON public.teachers_cloud(school_id);

-- STUDENTS (cloud mapping)
CREATE TABLE IF NOT EXISTS public.students_cloud (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_code text UNIQUE NOT NULL,
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
    status text NOT NULL DEFAULT 'enrolled'::text, -- enrolled | pending_approval | rejected
    is_deleted boolean NOT NULL DEFAULT false, enrolled_at date,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_students_class ON public.students_cloud(class_id);
CREATE INDEX IF NOT EXISTS idx_students_school ON public.students_cloud(school_id);

-- ATTENDANCE (final records)
CREATE TABLE IF NOT EXISTS public.attendance (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
    student_code text NOT NULL, teacher_code text NOT NULL, date date NOT NULL,
    status text NOT NULL, notes text, local_updated_at timestamptz NOT NULL,
    server_updated_at timestamptz NOT NULL DEFAULT now(),
    approved_by uuid REFERENCES public.teachers_cloud(id) ON DELETE SET NULL,
    conflict_version int NOT NULL DEFAULT 0, is_deleted boolean NOT NULL DEFAULT false,
    UNIQUE(student_code, date, school_id)
);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON public.attendance(student_code, date);

-- ATTENDANCE QUEUE (Bulk Staging/Write Buffer)
CREATE TABLE IF NOT EXISTS public.attendance_queue (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    teacher_code text NOT NULL, date date NOT NULL,
    payload jsonb NOT NULL, -- Array of objects: [{student_code: "...", status: "...", notes: "..."}, ...]
    status text NOT NULL DEFAULT 'pending', -- pending | processing | complete | error
    local_updated_at timestamptz NOT NULL, server_processed_at timestamptz, error_details text,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_attendance_queue_school_status ON public.attendance_queue(school_id, status);

-- USAGE COUNTERS (Billing/Metering)
CREATE TABLE IF NOT EXISTS public.usage_counters (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    month_year text NOT NULL, csv_exports int NOT NULL DEFAULT 0,
    classes_created int NOT NULL DEFAULT 0, teachers_created int NOT NULL DEFAULT 0,
    attendance_records_marked int NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(school_id, month_year)
);

-- EXPORT JOBS (For async export tasks)
CREATE TABLE IF NOT EXISTS public.export_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    export_type text NOT NULL, -- e.g., 'students', 'classes', 'attendance'
    filters jsonb, -- JSON string (instead of jsonb)
    status text NOT NULL DEFAULT 'pending', -- pending | processing | completed | failed
    file_path text,
    error_details text,
    created_by text,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (school_id) REFERENCES public.schools(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_export_jobs_school_status ON public.export_jobs(school_id, status);

-- AUDIT LOGS (Track all changes)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    entity_type text NOT NULL, -- e.g., 'school', 'class', 'teacher', 'student', 'attendance'
    entity_id text NOT NULL,
    action text NOT NULL, -- e.g., 'create', 'update', 'delete'
    actor text NOT NULL, -- teacher_code of who performed the action
    details jsonb, -- Additional context about the action
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_school ON public.audit_logs(school_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
