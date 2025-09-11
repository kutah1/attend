-- System Metrics Schema for Privacy-Aware Performance Tracking
-- This schema extends the existing attendance system with performance monitoring
-- while maintaining consistency with existing data structures and privacy controls

-- Create metrics type enum to match existing pattern of using enums
CREATE TYPE public.metric_type AS ENUM ('api', 'database', 'auth', 'sync');

-- Create system metrics table
CREATE TABLE IF NOT EXISTS public.system_metrics (
  id bigint NOT NULL DEFAULT nextval('system_metrics_id_seq'::regclass),
  school_id uuid NOT NULL,
  -- Using date type to match attendance_cloud pattern
  metric_date date NOT NULL,
  -- Time of day for more granular tracking while keeping date separate
  metric_time time with time zone NOT NULL,
  -- Metric type using enum for consistency
  metric_type public.metric_type NOT NULL,
  -- Path with identifiers removed for privacy
  path text NOT NULL,
  -- Performance metrics
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  error_count integer NOT NULL DEFAULT 0 CHECK (error_count >= 0),
  avg_response_time double precision NOT NULL DEFAULT 0,
  min_response_time double precision NOT NULL DEFAULT 0,
  max_response_time double precision NOT NULL DEFAULT 0,
  -- Using the same timestamp pattern as other tables
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  -- Primary key using bigint like attendance_cloud
  CONSTRAINT system_metrics_pkey PRIMARY KEY (id),
  -- Foreign key to schools with proper cascading
  CONSTRAINT system_metrics_school_id_fkey FOREIGN KEY (school_id) 
    REFERENCES public.schools(school_id) ON DELETE CASCADE,
  -- Ensure counts are valid
  CONSTRAINT system_metrics_count_check CHECK (error_count <= request_count),
  -- Ensure response times are valid
  CONSTRAINT system_metrics_response_times_check CHECK (
    avg_response_time >= 0 
    AND min_response_time >= 0 
    AND max_response_time >= 0
    AND max_response_time >= min_response_time
    AND avg_response_time >= min_response_time
    AND avg_response_time <= max_response_time
  ),
  -- Ensure metric date is valid (not in future)
  CONSTRAINT system_metrics_date_check CHECK (metric_date <= CURRENT_DATE)
);

-- Create sequence for ID generation (matching attendance_cloud pattern)
CREATE SEQUENCE IF NOT EXISTS public.system_metrics_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_system_metrics_school_date 
    ON public.system_metrics (school_id, metric_date);

CREATE INDEX IF NOT EXISTS idx_system_metrics_type_path 
    ON public.system_metrics (metric_type, path);

CREATE INDEX IF NOT EXISTS idx_system_metrics_created 
    ON public.system_metrics (created_at);

-- Create function to clean up old metrics (following existing patterns)
CREATE OR REPLACE FUNCTION public.cleanup_old_metrics()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    retention_days integer := 90;
BEGIN
    -- Only delete metrics for schools that are not active customers
    DELETE FROM public.system_metrics m
    USING public.schools s
    WHERE m.school_id = s.school_id
    AND m.metric_date < CURRENT_DATE - retention_days
    AND (
        NOT s.is_legit_customer 
        OR (s.trial_expires_at IS NOT NULL AND s.trial_expires_at < NOW())
    );
    
    -- For active customers, keep 180 days of data
    DELETE FROM public.system_metrics m
    USING public.schools s
    WHERE m.school_id = s.school_id
    AND m.metric_date < CURRENT_DATE - 180
    AND s.is_legit_customer;
END;
$$;

-- Create scheduled job for metrics cleanup (runs daily at midnight)
SELECT cron.schedule(
  'cleanup-old-metrics',
  '0 0 * * *',
  'SELECT public.cleanup_old_metrics()'
);

-- Set up security (following existing RLS patterns)
ALTER TABLE public.system_metrics ENABLE ROW LEVEL SECURITY;

-- Create policies matching existing pattern
DROP POLICY IF EXISTS system_metrics_select_policy ON public.system_metrics;
CREATE POLICY system_metrics_select_policy ON public.system_metrics
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.schools s
            WHERE s.school_id = system_metrics.school_id
            AND (
                -- Allow access if school is active
                s.is_legit_customer = true
                OR (s.trial_expires_at IS NOT NULL AND s.trial_expires_at > NOW())
            )
        )
    );

DROP POLICY IF EXISTS system_metrics_insert_policy ON public.system_metrics;
CREATE POLICY system_metrics_insert_policy ON public.system_metrics
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.schools s
            WHERE s.school_id = system_metrics.school_id
            AND (
                s.is_legit_customer = true
                OR (s.trial_expires_at IS NOT NULL AND s.trial_expires_at > NOW())
            )
        )
    );

-- Add helpful comments
COMMENT ON TABLE public.system_metrics IS 'Privacy-aware system metrics table storing aggregated performance data without PII';
COMMENT ON COLUMN public.system_metrics.path IS 'Sanitized API path with any PII or identifiers replaced with placeholders';
COMMENT ON COLUMN public.system_metrics.success_rate IS 'Percentage of successful requests (100 - error rate)';

-- Grant appropriate permissions
DO $$ 
BEGIN
  -- Grant access to authenticated users
  GRANT SELECT, INSERT, UPDATE ON public.system_metrics TO authenticated;
  
  -- Grant execute permission on cleanup function
  GRANT EXECUTE ON FUNCTION public.cleanup_old_metrics() TO authenticated;
END $$;

-- Sample queries aligned with existing patterns:

-- 1. Get daily performance metrics for a school
SELECT 
    m.metric_date,
    m.metric_type,
    sum(m.request_count) as total_requests,
    sum(m.error_count) as total_errors,
    avg(m.avg_response_time) as avg_response_time,
    max(m.max_response_time) as peak_response_time
FROM public.system_metrics m
INNER JOIN public.schools s ON s.school_id = m.school_id
WHERE 
    m.school_id = auth.jwt()->>'school_id'::uuid
    AND m.metric_date >= CURRENT_DATE - 7
    AND (
        s.is_legit_customer = true
        OR (s.trial_expires_at IS NOT NULL AND s.trial_expires_at > NOW())
    )
GROUP BY m.metric_date, m.metric_type
ORDER BY m.metric_date DESC, m.metric_type;

-- 2. Find performance issues by endpoint
WITH school_metrics AS (
    SELECT 
        m.path,
        m.metric_type,
        avg(m.avg_response_time) as avg_response_time,
        sum(m.request_count) as total_requests,
        sum(m.error_count) as total_errors
    FROM public.system_metrics m
    INNER JOIN public.schools s ON s.school_id = m.school_id
    WHERE 
        m.school_id = auth.jwt()->>'school_id'::uuid
        AND m.metric_date >= CURRENT_DATE - 7
        AND s.is_legit_customer = true
    GROUP BY m.path, m.metric_type
)
SELECT 
    path,
    metric_type,
    avg_response_time,
    total_requests,
    total_errors,
    CASE 
        WHEN total_requests > 0 THEN 
            ROUND((total_errors::float / total_requests * 100)::numeric, 2)
        ELSE 0
    END as error_rate
FROM school_metrics
WHERE total_requests > 0
ORDER BY avg_response_time DESC
LIMIT 10;

-- 3. Monitor API usage and errors by school
WITH daily_metrics AS (
    SELECT 
        s.school_name,
        m.metric_date,
        sum(m.request_count) as total_requests,
        sum(m.error_count) as total_errors,
        avg(m.avg_response_time) as avg_response_time
    FROM public.system_metrics m
    INNER JOIN public.schools s ON s.school_id = m.school_id
    WHERE 
        m.metric_date >= CURRENT_DATE - 30
        AND s.is_legit_customer = true
    GROUP BY s.school_name, m.metric_date
)
SELECT 
    school_name,
    sum(total_requests) as monthly_requests,
    sum(total_errors) as monthly_errors,
    avg(avg_response_time) as avg_response_time,
    CASE 
        WHEN sum(total_requests) > 0 THEN 
            ROUND((sum(total_errors)::float / sum(total_requests) * 100)::numeric, 2)
        ELSE 0
    END as error_rate
FROM daily_metrics
GROUP BY school_name
ORDER BY monthly_requests DESC;

-- 4. System health overview with trial status
WITH school_status AS (
    SELECT 
        m.school_id,
        s.school_name,
        s.is_legit_customer,
        s.trial_expires_at,
        sum(m.request_count) as total_requests,
        sum(m.error_count) as total_errors,
        avg(m.avg_response_time) as avg_response_time
    FROM public.system_metrics m
    INNER JOIN public.schools s ON s.school_id = m.school_id
    WHERE m.metric_date = CURRENT_DATE
    GROUP BY m.school_id, s.school_name, s.is_legit_customer, s.trial_expires_at
)
SELECT 
    COUNT(*) as total_schools,
    COUNT(*) FILTER (WHERE is_legit_customer) as paid_schools,
    COUNT(*) FILTER (WHERE NOT is_legit_customer AND trial_expires_at > NOW()) as trial_schools,
    sum(total_requests) as total_requests,
    sum(total_errors) as total_errors,
    avg(avg_response_time) as avg_response_time,
    CASE 
        WHEN sum(total_requests) > 0 THEN 
            ROUND((sum(total_errors)::float / sum(total_requests) * 100)::numeric, 2)
        ELSE 0
    END as overall_error_rate
FROM school_status;