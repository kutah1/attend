```sql
CREATE TABLE IF NOT EXISTS public.attendance (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    date date NOT NULL,
    status text NOT NULL,
    notes text,
    local_updated_at timestamptz NOT NULL,
    server_updated_at timestamptz NOT NULL DEFAULT now(),
    is_deleted boolean NOT NULL DEFAULT false,
    
    -- Foreign Key Relationships
    student_id uuid NOT NULL REFERENCES public.students_cloud(id) ON DELETE CASCADE,
    class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    teacher_id uuid NOT NULL REFERENCES public.teachers_cloud(id) ON DELETE CASCADE,
    school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    
    -- The user who approved a potential change, if any
    approved_by uuid REFERENCES public.teachers_cloud(id) ON DELETE SET NULL,

    -- Unique constraint to prevent duplicate attendance records for the same student on the same day
    UNIQUE(student_id, date)
);
```