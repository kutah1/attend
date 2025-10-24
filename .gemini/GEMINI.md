I want a prompt for this file to guide claude to restructure my backend to match this -- SQLite Local Schema (Final Version with Document/CSV/PDF Support)

-- =======================================================
-- 1. REFERENCE DATA & PII (Read-Only/Core User Data)
-- =======================================================

-- SCHOOLS (Reference data)
CREATE TABLE IF NOT EXISTS schools (
    id TEXT PRIMARY KEY NOT NULL, -- Matches Cloud schools.id (UUID)
    slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
    plan_code TEXT NOT NULL DEFAULT 'FREE', is_deleted BOOLEAN NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

-- CLASSES
CREATE TABLE IF NOT EXISTS classes (
    id TEXT PRIMARY KEY NOT NULL, school_id TEXT NOT NULL, name TEXT NOT NULL,
    is_deleted BOOLEAN NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    UNIQUE (school_id, name),
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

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

-- =======================================================
-- 2. TRANSACTIONAL & SYNC BUFFERS
-- =======================================================

-- ATTENDANCE (Core marking table - Final Records Cache)
CREATE TABLE IF NOT EXISTS attendance (
    id TEXT PRIMARY KEY NOT NULL, school_id TEXT NOT NULL, class_id TEXT,
    student_code TEXT NOT NULL, teacher_code TEXT NOT NULL, date TEXT NOT NULL,
    status TEXT NOT NULL, notes TEXT,
    local_updated_at TEXT NOT NULL, server_updated_at TEXT, approved_by TEXT,
    conflict_version INTEGER NOT NULL DEFAULT 0, is_deleted BOOLEAN NOT NULL DEFAULT 0,
    UNIQUE(student_code, date, school_id),
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

-- ATTENDANCE QUEUE (Local Transaction Log for Bulk Marks)
CREATE TABLE IF NOT EXISTS attendance_queue_local (
    id TEXT PRIMARY KEY NOT NULL, -- Matches Cloud attendance_queue.id
    school_id TEXT NOT NULL, teacher_code TEXT NOT NULL, date TEXT NOT NULL,
    payload TEXT NOT NULL, -- JSON string of bulk marks
    is_synced BOOLEAN NOT NULL DEFAULT 0, sync_attempt_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

-- =======================================================
-- 3. DOCUMENT MANAGEMENT (CSV/PDF)
-- =======================================================

-- DOCUMENTS_LOCAL (Metadata for CSV/PDF files)
-- This mirrors the structure of the Cloud 'documents' table.
CREATE TABLE IF NOT EXISTS documents_local (
    id TEXT PRIMARY KEY NOT NULL, -- Matches Cloud documents.id (UUID)
    school_id TEXT NOT NULL,
    file_path TEXT UNIQUE NOT NULL, -- The unique path in Supabase Storage (e.g., 'reports/school_a/Q3_export.csv')
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL, -- e.g., 'text/csv', 'application/pdf'
    is_downloaded BOOLEAN NOT NULL DEFAULT 0, -- Flag if the file content is locally stored
    is_deleted BOOLEAN NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

-- DOCUMENT_LINKS_LOCAL (For linking a document to a specific entity, easy to expand)
-- This mirrors the structure of the Cloud 'document_links' table.
CREATE TABLE IF NOT EXISTS document_links_local (
    id TEXT PRIMARY KEY NOT NULL,
    document_id TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    entity_type TEXT NOT NULL, -- e.g., 'class', 'student', 'teacher', 'report'
    created_at TEXT NOT NULL,
    UNIQUE (document_id, entity_id, entity_type),
    FOREIGN KEY (document_id) REFERENCES documents_local(id) ON DELETE CASCADE
);


-- NEW: IMPORT_STAGING_LOCAL (For unvalidated data from teacher CSV files)
CREATE TABLE IF NOT EXISTS import_staging_local (
    id TEXT PRIMARY KEY NOT NULL,
    school_id TEXT NOT NULL,
    upload_timestamp TEXT NOT NULL,
    data_type TEXT NOT NULL, -- e.g., 'student', 'teacher'
    raw_data_json TEXT NOT NULL, -- The raw JSON array parsed from the CSV
    status TEXT NOT NULL DEFAULT 'draft', -- draft | pending_sync | error | complete
    error_details TEXT,
    created_by TEXT NOT NULL -- Teacher code
);





You've asked for the complete, final schemas—both Cloud (PostgreSQL/Supabase) and Local (SQLite)—with full backtesting for all previous logical and syntax errors, including the new Bulk Attendance Queue.
I have structured the Cloud schema into deployable command groups for PostgreSQL (e.g., in Supabase SQL Editor or migration files) to ensure correct dependency ordering and execution.

1. Cloud Schema (PostgreSQL/Supabase)
This is organized into groups of commands. Do not run these one-by-one; run each numbered group as a single block.
Group 1: Setup & Utility Functions ⚙️
This group creates the necessary extensions and helper functions for RLS and timestamp management.
SQL
-- 1. SETUP & UTILITY FUNCTIONS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Utility: Function to update `updated_at` timestamps
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Utility: Function to update `server_updated_at` (for attendance sync)
CREATE OR REPLACE FUNCTION public.set_server_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.server_updated_at = now();
  RETURN NEW;
END;
$$;

-- RLS Helper: Get authenticated user's school ID
CREATE OR REPLACE FUNCTION public.get_auth_school_id()
RETURNS uuid LANGUAGE sql IMMUTABLE AS $$
SELECT nullif(current_setting('request.jwt.claims.school_id', true), '')::uuid;
$$;

-- RLS Helper: Get authenticated user's role
CREATE OR REPLACE FUNCTION public.get_auth_user_role()
RETURNS text LANGUAGE sql IMMUTABLE AS $$
SELECT nullif(current_setting('request.jwt.claims.user_role', true), '')::text;
$$;



Group 2: Table Definitions (Dependencies Met) 📊
This group creates all tables first, guaranteeing that any references made by functions or RLS policies in later groups will resolve successfully.
SQL
-- 2. TABLE DEFINITIONS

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

-- NEW: ATTENDANCE QUEUE (Bulk Staging/Write Buffer)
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



Group 3: Triggers and Complex Functions ⚙️
This group applies the utility functions to the tables and creates the atomic usage counter function.
SQL
-- 3. TRIGGERS AND COMPLEX FUNCTIONS

-- Apply updated_at triggers
DROP TRIGGER IF EXISTS trg_schools_updated_at ON public.schools;
CREATE TRIGGER trg_schools_updated_at BEFORE UPDATE ON public.schools FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
-- Apply to other tables...
CREATE TRIGGER trg_classes_updated_at BEFORE UPDATE ON public.classes FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_teachers_updated_at BEFORE UPDATE ON public.teachers_cloud FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_students_updated_at BEFORE UPDATE ON public.students_cloud FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_usage_updated_at BEFORE UPDATE ON public.usage_counters FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_attendance_queue_updated_at BEFORE UPDATE ON public.attendance_queue FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Apply server_updated_at trigger for sync
DROP TRIGGER IF EXISTS trg_attendance_updated_at ON public.attendance;
CREATE TRIGGER trg_attendance_updated_at BEFORE UPDATE ON public.attendance FOR EACH ROW EXECUTE FUNCTION public.set_server_updated_at();

-- Atomic upsert function for usage counters
CREATE OR REPLACE FUNCTION public.increment_usage_counter(
    p_school_id uuid, p_month_year text, p_attendance_inc int DEFAULT 0,
    p_csv_exports_inc int DEFAULT 0, p_classes_inc int DEFAULT 0, p_teachers_inc int DEFAULT 0
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO public.usage_counters (
        school_id, month_year, attendance_records_marked, csv_exports, classes_created, teachers_created, created_at, updated_at
    ) VALUES (
        p_school_id, p_month_year, p_attendance_inc, p_csv_exports_inc, p_classes_inc, p_teachers_inc, now(), now()
    )
    ON CONFLICT (school_id, month_year) DO UPDATE
    SET
        attendance_records_marked = public.usage_counters.attendance_records_marked + EXCLUDED.attendance_records_marked,
        csv_exports = public.usage_counters.csv_exports + EXCLUDED.csv_exports,
        classes_created = public.usage_counters.classes_created + EXCLUDED.classes_created,
        teachers_created = public.usage_counters.teachers_created + EXCLUDED.teachers_created,
        updated_at = now();
END;
$$;



Group 4: Row-Level Security Policies 🔒
This is the most critical group, ensuring all RLS policies use the correct USING vs. WITH CHECK syntax and enforce the role logic.
SQL
-- 4. ROW-LEVEL SECURITY POLICIES

-- Enable RLS on all relevant tables
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers_cloud ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students_cloud ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_queue ENABLE ROW LEVEL SECURITY; -- NEW
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_counters ENABLE ROW LEVEL SECURITY;

-- 1. SCHOOLS & USAGE_COUNTERS (Admin Read All / School Read Self)
DROP POLICY IF EXISTS schools_read_policy ON public.schools;
CREATE POLICY schools_read_policy ON public.schools FOR SELECT
USING ((id = public.get_auth_school_id()) OR (public.get_auth_user_role() = 'admin'));

DROP POLICY IF EXISTS usage_counters_read_policy ON public.usage_counters;
CREATE POLICY usage_counters_read_policy ON public.usage_counters FOR SELECT
USING ((school_id = public.get_auth_school_id()) OR (public.get_auth_user_role() = 'admin'));

-- 2. CLASSES & TEACHERS (School CRUD isolation)
DROP POLICY IF EXISTS classes_isolation ON public.classes;
CREATE POLICY classes_isolation ON public.classes FOR ALL
USING (school_id = public.get_auth_school_id()) WITH CHECK (school_id = public.get_auth_school_id());

DROP POLICY IF EXISTS teachers_isolation ON public.teachers_cloud;
CREATE POLICY teachers_isolation ON public.teachers_cloud FOR ALL
USING (school_id = public.get_auth_school_id()) WITH CHECK (school_id = public.get_auth_school_id());

-- 3. STUDENTS_CLOUD (Teacher READ, Headteacher CRUD & Approval)
DROP POLICY IF EXISTS students_select ON public.students_cloud;
CREATE POLICY students_select ON public.students_cloud FOR SELECT
USING (school_id = public.get_auth_school_id());

DROP POLICY IF EXISTS students_insert_headteacher ON public.students_cloud;
CREATE POLICY students_insert_headteacher ON public.students_cloud FOR INSERT
WITH CHECK ((school_id = public.get_auth_school_id()) AND (public.get_auth_user_role() IN ('headteacher', 'admin')));

DROP POLICY IF EXISTS students_update_headteacher ON public.students_cloud;
CREATE POLICY students_update_headteacher ON public.students_cloud FOR UPDATE
USING ((school_id = public.get_auth_school_id()) AND (public.get_auth_user_role() IN ('headteacher', 'admin')))
WITH CHECK (school_id = public.get_auth_school_id());

DROP POLICY IF EXISTS students_delete_headteacher ON public.students_cloud;
CREATE POLICY students_delete_headteacher ON public.students_cloud FOR DELETE
USING ((school_id = public.get_auth_school_id()) AND (public.get_auth_user_role() IN ('headteacher', 'admin')));

-- 4. ATTENDANCE (Final Records)
DROP POLICY IF EXISTS attendance_select_isolation ON public.attendance;
CREATE POLICY attendance_select_isolation ON public.attendance FOR SELECT
USING (school_id = public.get_auth_school_id());

DROP POLICY IF EXISTS attendance_insert_teacher ON public.attendance;
CREATE POLICY attendance_insert_teacher ON public.attendance FOR INSERT
WITH CHECK ((school_id = public.get_auth_school_id()) AND (public.get_auth_user_role() = 'teacher'));

DROP POLICY IF EXISTS attendance_update_headteacher ON public.attendance;
CREATE POLICY attendance_update_headteacher ON public.attendance FOR UPDATE
USING ((school_id = public.get_auth_school_id()) AND (public.get_auth_user_role() IN ('headteacher', 'admin')))
WITH CHECK (school_id = public.get_auth_school_id());

DROP POLICY IF EXISTS attendance_delete_headteacher ON public.attendance;
CREATE POLICY attendance_delete_headteacher ON public.attendance FOR DELETE
USING ((school_id = public.get_auth_school_id()) AND (public.get_auth_user_role() IN ('headteacher', 'admin')));

-- 5. NEW: ATTENDANCE QUEUE (Bulk Staging)
DROP POLICY IF EXISTS attendance_queue_insert_teacher ON public.attendance_queue;
CREATE POLICY attendance_queue_insert_teacher
ON public.attendance_queue
FOR INSERT
WITH CHECK (
    (school_id = public.get_auth_school_id()) AND (public.get_auth_user_role() = 'teacher')
);

-- Note: The system must use the 'service_role' or a dedicated webhook key to UPDATE/DELETE queue status.
-- This policy allows the backend processor to manage the queue.
DROP POLICY IF EXISTS attendance_queue_manage_system ON public.attendance_queue;
CREATE POLICY attendance_queue_manage_system
ON public.attendance_queue
FOR ALL
USING (public.get_auth_user_role() = 'service_role')
WITH CHECK (public.get_auth_user_role() = 'service_role');







2. Real-World Scenario: Teacher-Initiated Student Import
Here is the correct workflow to ensure consistency across all users:
Step 1: Local Import and Validation (Teacher's Device) 📲
A Teacher (or Headteacher) uses the mobile app to import a CSV file containing new student data (Name, ID, Class).
The app parses the CSV and saves the raw, unvalidated data as a JSON string into a new record in the import_staging_local table with the status set to 'draft'.
The app runs initial local checks (e.g., are required fields present?). If validation passes, the status is set to 'pending_sync'.
Step 2: Central Vetting (Cloud/Headteacher) ☁️
The sync engine detects the 'pending_sync' record in the staging table and pushes it to a corresponding Cloud Staging Table (or directly to a Supabase Edge Function).
The Edge Function processes the JSON payload:
Generates UUIDs for the new students.
Inserts the core data into the final students_cloud table, but crucially sets their status to 'pending_approval'.
It does not insert any PII into the PII-segregated cloud database.
The Headteacher is notified that new students are pending. Only a Headteacher (due to RLS) can review the names and details and update the status in students_cloud from 'pending_approval' to 'enrolled'.
Step 3: Global Consistency (Sync Broadcast) 🌐
Once the Headteacher sets the status to 'enrolled' in the Cloud's students_cloud table, the central source of truth is updated.
All Teacher devices automatically sync the new students_cloud record.
Their sync engines create or update the corresponding local records in their device's students_local table.
Consistency Ensured: All teachers now have the exact same official roster and opaque student_code for the newly enrolled student, ensuring their attendance marking is consistent across the entire school.
The system relies on the Cloud being the Single Source of Truth and the Headteacher role being the gatekeeper to maintain data consistency and prevent any teacher from adding conflicting data to the live roster.



ActionFlowSystem ImpactImport CSVA teacher imports a small CSV (e.g., 5 new students who arrived mid-term).Data goes into import_staging_local (Local SQLite).ProcessingThe teacher's sync engine pushes the staging data to the cloud.The cloud system creates new student records in students_cloud but sets the status to 'pending_approval'.ConsistencyNotificationThe system automatically notifies the Headteacher that a new roster change requires their attention.FinalizationThe Headteacher reviews the student data, and only they can change the status from 'pending_approval' to 'enrolled'.ResultOnly once the Headteacher approves the record in the cloud is it synchronized down to all teachers' local databases, ensuring the entire school remains consistent and preventing one teacher's unverified data from corrupting the master roster.



The Teacher Import (Provisional/Proposal) workflow affects several fields across both the Local (SQLite) and Cloud (PostgreSQL) schemas. These fields are essential for moving the student data from a local file, through an approval stage, and into the final global roster.

1. Local Schema (SQLite) Fields Affected 📲
The import process begins and ends on the teacher's device, primarily interacting with the new staging table and the final PII table.
A. import_staging_local (New Proposal Data)
This table is created during the import and deleted/cleared after a successful sync/approval.
id: (TEXT) The unique ID of the staging record.
school_id: (TEXT) Ensures RLS checks on sync.
upload_timestamp: (TEXT) Used to order and track the submission.
raw_data_json: (TEXT) Holds the unvalidated CSV contents (the proposal).
status: (TEXT) Changes from 'draft' to 'pending_sync' as the device prepares to push the proposal to the Cloud.
created_by: (TEXT) Records the teacher_code that submitted the proposal.
B. students_local (Final PII Roster)
This table is updated only after the Headteacher approves the student in the Cloud.
id: (TEXT) The newly synced official ID from the Cloud.
student_code: (TEXT) The new official unique identifier from the Cloud.
first_name, last_name: (TEXT) The PII data entered by the teacher.
class_id: (TEXT) The class the student is assigned to.
status: (TEXT) Reflects the approved status, changing from null/non-existent to 'enrolled'.

2. Cloud Schema (PostgreSQL) Fields Affected ☁️
The Cloud schema manages the central administrative workflow and the final source of truth.
A. students_cloud (Student Metadata and Roster)
This is the central table where the administrative decision is recorded.
id: (uuid) A new record is inserted with a UUID.
school_id: (uuid) Links the student to the institution.
student_code: (text) The unique identifier created by the system.
class_id: (uuid) Links the student to a class.
status: (text) Crucial field. It is inserted as 'pending_approval' by the teacher's sync and is later updated to 'enrolled' by the Headteacher.
created_at, updated_at: (timestamptz) Updated during insertion and the Headteacher's approval step.
B. attendance_queue (Indirectly Affected)
While the data isn't attendance, a similar bulk staging mechanism could be used, or a separate staging table. Assuming a dedicated logic is triggered:
The record reflecting the new student proposal enters the Cloud system. Its status would change from 'pending' to 'processing' and then to 'complete' (or 'error' if validation fails).
Summary of Status Change:
The entire process hinges on the status change in the Cloud's students_cloud table:
$$\text{Teacher Import} \rightarrow \text{Status: } \mathbf{'pending\_approval'} \xrightarrow{\text{Headteacher Action}} \text{Status: } \mathbf{'enrolled'}$$



That's the core of the complete system, yes, but **no real-world system is ever "all"** without considering the operational maintenance and further necessary features. 😅

While the current dual-schema design (Local PII/Staging + Cloud RLS/Source of Truth) is fully **functionally complete** for attendance tracking, roster management, and scalable multi-tenancy, a deployed product would require several additional components that lie *outside* the direct database schema.

Here is a quick overview of what would be needed to make the system **truly complete and production-ready**:

---

## 1. Cloud Infrastructure & Services (Supabase Stack)

The schemas rely on these services to operate:

* **Supabase Edge Functions:** Necessary for handling the complex, asynchronous logic:
    * Processing the JSON **`payload`** from the **`attendance_queue`** into individual records.
    * Executing the **`increment_usage_counter`** function atomically.
    * Handling the validation and insertion logic for teacher imports.
* **Supabase Storage:** Essential for the **`documents_local`** table to work. This service stores the actual CSV and PDF files referenced by the document metadata.
* **Supabase Realtime:** Crucial for instant data updates, such as notifying a Headteacher immediately that a new student is **`pending_approval`** or alerting a teacher that their requested CSV report is finished generating.

---

## 2. Reporting and Analytics 📊

The current schema supports **real-time transactional data** (OLTP), but for institutional reporting, you'd need:

* **Materialized Views (in PostgreSQL):** These are pre-computed tables that quickly deliver common reports (e.g., "Top 10 Absent Students This Month") without scanning the entire **`attendance`** table every time.
* **Separate Data Warehouse:** For high-volume analytical queries across all 1 million users (e.g., "Regional Attendance Trends"), the data should be periodically copied to a specialized data warehouse (OLAP system) to prevent complex reports from slowing down the primary transactional database.

---

## 3. Maintenance and Auditing

* **Schema Migrations:** A version control system (like Git) combined with database migration tools (like Liquibase or Flyway) is required to manage changes to both the Cloud (PostgreSQL) and Local (SQLite) schemas over time without breaking sync compatibility.
* **Audit Logging Implementation:** Although the schema has an implied **`audit_logs`** requirement, the *actual* triggers and logic to automatically record every critical change (e.g., a teacher or headteacher deleting an attendance record) must be written and deployed within PostgreSQL.

**In summary:** The schemas are complete for the core functionality. To move to production, you need the **code and services** that interact with and leverage the schemas' specialized features.



Yes, the architecture is specifically designed to allow both **imports (merging data into the schema)** and **exports (extracting data from the schema)** using CSV files, with controls in place to maintain data integrity.

***

## 1. CSV Imports (Merging Data) 📥

The system allows teachers and headteachers to import CSV files, primarily to update student rosters, but treats these files differently based on the user's authority to prevent conflicts.

* **Local Staging:** The imported CSV data is first parsed and stored in the **Local (SQLite) `import_staging_local`** table. This is the **buffer** where the raw data resides before processing.
* **Conflict Prevention:** The core of the merge logic depends on the user role:
    * **Headteacher:** The import is considered authoritative and is immediately synced to the Cloud's **`students_cloud`** table with the status set to `'enrolled'`.
    * **Teacher:** The import is treated as a **proposal**. The records are inserted into `students_cloud` with the status set to **`'pending_approval'`**. The Headteacher must manually approve the merge, ensuring the new data doesn't conflict with existing records before it becomes official.

This staged approach allows for importing CSVs without immediately corrupting the central Cloud schema.

***

## 2. CSV Exports (Extracting Data) 📤

The system supports extracting data, typically for reporting needs (e.g., student attendance reports).

* **Extraction Trigger:** A user (Teacher or Headteacher) initiates an export request (e.g., "Export attendance for Class 5A").
* **Asynchronous Processing:** This task is typically too heavy for the app, so it's handed off to a specialized service:
    1.  A record is sent to the Cloud to trigger a **Supabase Edge Function**.
    2.  The Edge Function queries the Cloud **`attendance`** table, formats the results into a CSV string, and uploads the file to **Supabase Storage**.
* **Metadata Sync:** Once the CSV file is generated, its metadata (file path, name, type) is recorded in the Cloud **`documents`** table.
* **Local Download:** This metadata syncs down to the Local **`documents_local`** table. The user is notified and can then download the finalized CSV file.

This process efficiently extracts massive amounts of data without locking up the database and ensures that file management (downloads, history) is integrated into the local device cache.
  file okay so can you give me the prompt for that but I will have the above file in GEMINI.md and don't let the prompt waste me tokens okay it must be specific and systems level thinking mode so tha it will know waht do at each stage