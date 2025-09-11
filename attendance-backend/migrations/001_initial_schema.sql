-- ============================================================================
-- ATTENDANCE SYSTEM - SUPABASE MIGRATION
-- Privacy-first multi-tenant school attendance system with RLS enforcement
-- ============================================================================

-- Enable Row Level Security (RLS) on all tables
-- Drop existing tables if they exist (for clean rebuild)
DROP TABLE IF EXISTS public.attendance_cloud CASCADE;
DROP TABLE IF EXISTS public.students_cloud CASCADE;
DROP TABLE IF EXISTS public.keys_issued CASCADE;
DROP TABLE IF EXISTS public.schools CASCADE;
DROP FUNCTION IF EXISTS public.current_school_id() CASCADE;
DROP FUNCTION IF EXISTS public.school_has_access(uuid) CASCADE;

-- ============================================================================
-- CORE TABLES
-- ============================================================================

-- Schools table - master tenant registry
CREATE TABLE public.schools (
    school_id uuid NOT NULL DEFAULT gen_random_uuid(),
    school_name text NOT NULL,
    region text,
    is_legit_customer boolean NOT NULL DEFAULT false,
    trial_expires_at timestamp with time zone DEFAULT (now() + interval '14 days'),
    status_reason text,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT schools_pkey PRIMARY KEY (school_id),
    CONSTRAINT schools_school_name_unique UNIQUE (school_name)
);

-- Students cloud table - anonymized student data only
CREATE TABLE public.students_cloud (
    school_id uuid NOT NULL,
    student_token text NOT NULL,
    class_token text,
    status text NOT NULL CHECK (status = ANY (ARRAY['active'::text, 'inactive'::text])),
    effective_from date NOT NULL,
    effective_to date,
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    attributes_hash text, -- For change detection
    CONSTRAINT students_cloud_pkey PRIMARY KEY (school_id, student_token),
    CONSTRAINT students_cloud_school_id_fkey FOREIGN KEY (school_id) REFERENCES public.schools(school_id) ON DELETE CASCADE
);

-- Attendance cloud table - anonymized attendance records
CREATE TABLE public.attendance_cloud (
    id bigint NOT NULL DEFAULT nextval('attendance_cloud_id_seq'::regclass),
    school_id uuid NOT NULL,
    student_token text NOT NULL,
    att_date date NOT NULL,
    period text,
    status text NOT NULL CHECK (status = ANY (ARRAY['present'::text, 'absent'::text, 'late'::text])),
    reason_code text,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT attendance_cloud_pkey PRIMARY KEY (id),
    CONSTRAINT attendance_cloud_school_id_fkey FOREIGN KEY (school_id) REFERENCES public.schools(school_id) ON DELETE CASCADE,
    CONSTRAINT attendance_cloud_student_fkey FOREIGN KEY (school_id, student_token) REFERENCES public.students_cloud(school_id, student_token) ON DELETE CASCADE
);

-- Create sequence for attendance_cloud if it doesn't exist
CREATE SEQUENCE IF NOT EXISTS attendance_cloud_id_seq;

-- Keys issued table - audit trail for encryption keys
CREATE TABLE public.keys_issued (
    key_id uuid NOT NULL DEFAULT gen_random_uuid(),
    school_id uuid NOT NULL,
    hash_digest text NOT NULL,
    issued_at timestamp with time zone NOT NULL DEFAULT now(),
    expires_at timestamp with time zone,
    revoked_at timestamp with time zone,
    CONSTRAINT keys_issued_pkey PRIMARY KEY (key_id),
    CONSTRAINT keys_issued_school_id_fkey FOREIGN KEY (school_id) REFERENCES public.schools(school_id) ON DELETE CASCADE
);

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Extract school_id from JWT token in app_metadata
CREATE OR REPLACE FUNCTION public.current_school_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    school_uuid uuid;
BEGIN
    -- Extract school_id from JWT app_metadata
    SELECT (auth.jwt() ->> 'app_metadata')::json ->> 'school_id' INTO school_uuid;
    
    -- Return null if not found or invalid
    IF school_uuid IS NULL THEN
        RETURN NULL;
    END IF;
    
    RETURN school_uuid;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$;

-- Check if school has access (paid or trial active)
CREATE OR REPLACE FUNCTION public.school_has_access(school_uuid uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    school_record record;
BEGIN
    -- Handle null input
    IF school_uuid IS NULL THEN
        RETURN false;
    END IF;
    
    -- Get school record
    SELECT is_legit_customer, trial_expires_at
    INTO school_record
    FROM public.schools
    WHERE school_id = school_uuid;
    
    -- School not found
    IF NOT FOUND THEN
        RETURN false;
    END IF;
    
    -- Paid customer always has access
    IF school_record.is_legit_customer = true THEN
        RETURN true;
    END IF;
    
    -- Trial customer - check expiry
    IF school_record.trial_expires_at IS NULL THEN
        RETURN false;
    END IF;
    
    RETURN school_record.trial_expires_at > now();
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students_cloud ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_cloud ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keys_issued ENABLE ROW LEVEL SECURITY;

-- Schools table policies
CREATE POLICY "schools_select_own" ON public.schools
    FOR SELECT USING (school_id = current_school_id() AND school_has_access(school_id));

CREATE POLICY "schools_update_own" ON public.schools
    FOR UPDATE USING (school_id = current_school_id() AND school_has_access(school_id));

-- Students cloud policies
CREATE POLICY "students_select_own_school" ON public.students_cloud
    FOR SELECT USING (school_id = current_school_id() AND school_has_access(school_id));

CREATE POLICY "students_insert_own_school" ON public.students_cloud
    FOR INSERT WITH CHECK (school_id = current_school_id() AND school_has_access(school_id));

CREATE POLICY "students_update_own_school" ON public.students_cloud
    FOR UPDATE USING (school_id = current_school_id() AND school_has_access(school_id));

CREATE POLICY "students_delete_own_school" ON public.students_cloud
    FOR DELETE USING (school_id = current_school_id() AND school_has_access(school_id));

-- Attendance cloud policies
CREATE POLICY "attendance_select_own_school" ON public.attendance_cloud
    FOR SELECT USING (school_id = current_school_id() AND school_has_access(school_id));

CREATE POLICY "attendance_insert_own_school" ON public.attendance_cloud
    FOR INSERT WITH CHECK (school_id = current_school_id() AND school_has_access(school_id));

CREATE POLICY "attendance_update_own_school" ON public.attendance_cloud
    FOR UPDATE USING (school_id = current_school_id() AND school_has_access(school_id));

CREATE POLICY "attendance_delete_own_school" ON public.attendance_cloud
    FOR DELETE USING (school_id = current_school_id() AND school_has_access(school_id));

-- Keys issued policies
CREATE POLICY "keys_select_own_school" ON public.keys_issued
    FOR SELECT USING (school_id = current_school_id() AND school_has_access(school_id));

CREATE POLICY "keys_insert_own_school" ON public.keys_issued
    FOR INSERT WITH CHECK (school_id = current_school_id() AND school_has_access(school_id));

-- ============================================================================
-- PERFORMANCE INDEXES
-- ============================================================================

-- Primary performance indexes for multi-tenant queries
CREATE INDEX idx_students_cloud_school_class ON public.students_cloud(school_id, class_token);
CREATE INDEX idx_students_cloud_status ON public.students_cloud(school_id, status) WHERE status = 'active';
CREATE INDEX idx_attendance_cloud_school_date ON public.attendance_cloud(school_id, att_date DESC);
CREATE INDEX idx_attendance_cloud_student_date ON public.attendance_cloud(school_id, student_token, att_date DESC);
CREATE INDEX idx_attendance_cloud_period ON public.attendance_cloud(school_id, att_date, period);
CREATE INDEX idx_schools_trial_expiry ON public.schools(trial_expires_at) WHERE is_legit_customer = false;

-- ============================================================================
-- VIEWS FOR ANALYTICS
-- ============================================================================

-- School usage summary view for admin dashboard
CREATE OR REPLACE VIEW public.school_usage_summary AS
SELECT 
    s.school_id,
    s.school_name,
    s.region,
    s.is_legit_customer,
    s.trial_expires_at,
    s.created_at,
    COALESCE(student_stats.active_students, 0) as active_students,
    COALESCE(student_stats.total_students, 0) as total_students,
    COALESCE(att_stats.attendance_records_30d, 0) as attendance_records_30d,
    COALESCE(att_stats.last_attendance_date, NULL) as last_attendance_date,
    CASE 
        WHEN s.is_legit_customer THEN 'paid'
        WHEN s.trial_expires_at > now() THEN 'trial_active'
        ELSE 'trial_expired'
    END as access_status
FROM public.schools s
LEFT JOIN (
    SELECT 
        school_id,
        COUNT(*) as total_students,
        COUNT(*) FILTER (WHERE status = 'active') as active_students
    FROM public.students_cloud 
    GROUP BY school_id
) student_stats ON s.school_id = student_stats.school_id
LEFT JOIN (
    SELECT 
        school_id,
        COUNT(*) as attendance_records_30d,
        MAX(att_date) as last_attendance_date
    FROM public.attendance_cloud 
    WHERE att_date >= (CURRENT_DATE - INTERVAL '30 days')
    GROUP BY school_id
) att_stats ON s.school_id = att_stats.school_id;

-- ============================================================================
-- TRIGGERS FOR AUDIT AND MAINTENANCE
-- ============================================================================

-- Update updated_at timestamp automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply to relevant tables
CREATE TRIGGER update_schools_updated_at BEFORE UPDATE ON public.schools
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_students_cloud_updated_at BEFORE UPDATE ON public.students_cloud
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- SECURITY NOTES
-- ============================================================================

-- Grant necessary permissions to authenticated users
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.students_cloud TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_cloud TO authenticated;
GRANT SELECT, UPDATE ON public.schools TO authenticated;
GRANT SELECT, INSERT ON public.keys_issued TO authenticated;
GRANT SELECT ON public.school_usage_summary TO authenticated;

-- Grant sequence usage
GRANT USAGE, SELECT ON SEQUENCE attendance_cloud_id_seq TO authenticated;

-- ============================================================================
-- SAMPLE DATA FOR TESTING (Optional - remove for production)
-- ============================================================================

-- Insert a sample school for testing
INSERT INTO public.schools (school_name, region, is_legit_customer, trial_expires_at, status_reason)
VALUES 
    ('Test Primary School', 'Greater Accra', false, now() + interval '14 days', 'Trial period'),
    ('Demo High School', 'Ashanti', true, null, 'Paid customer');

-- Note: To create admin users, use the Supabase Auth Admin API:
-- await supabaseAdmin.auth.admin.createUser({
--   email: 'admin@testprimary.edu.gh',
--   password: 'SecurePassword123',
--   email_confirm: true,
--   app_metadata: { school_id: 'SCHOOL_UUID_FROM_ABOVE' }
-- })

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================
