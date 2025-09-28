Nice — I’ll rewrite the whole project spec and produce a fresh, developer-ready blueprint you 
can hand to a Cloud AI or a backend dev. This will: 
● Reset the architecture to a clean, consistent design (cloud-first non-PII/PII decision = 
plain-text PII in cloud for MVP with signed consent). 
● Provide an updated Supabase (Postgres) schema (the “super-big” schema) ready for 
migration. 
● Provide a local DB (SQLite) schema for client devices (headteacher) that matches the 
offline-first design and clarifies which fields are PII and which are cloud-only. 
● Give step-by-step migration / reinstall / reset instructions (including backup and how to 
clear audit logs safely). 
● List required API endpoints and sample request/response payloads (plain JavaScript 
server usage). 
● State operational, security, and legal notes, plus an explicit “next steps” checklist. 
I’ll assume the MVP decision: PII (student names, DOB, guardian phone etc.) will be stored 
in the cloud in plain text for the pilot, only after the school/admin signs a consent form. 
Locally the headteacher device keeps a copy (SQLite) for offline operation and sync. Later we 
will upgrade to encryption/envelope schemes. 
Attendance App — Fresh Project Spec 
(Cloud-First, Local-Enabled MVP) 
1 — High-level architecture (reset) 
● Clients: React.js frontend (browser), headteacher device runs client that persists to local 
SQLite (index.db) via sql.js / IndexedDB or native SQLite on mobile. 
● Backend: Node.js (plain JavaScript), REST API, authenticates users, enforces business 
rules, validates payloads, writes/reads Supabase (Postgres) cloud DB. Backend does 
not encrypt PII for the MVP. 
● Cloud DB: Supabase Postgres holds canonical data (including PII in plain text for MVP). 
● Sync model: Clients write local changes to their local SQLite; sync service in client 
pushes changes to backend (bulk batches). Backend resolves conflicts (last-writer-wins 
using local_updated_at), logs actions in audit_logs (cloud). 
● Consent & legal: Before onboarding any school, collect signed consent (digital form) 
allowing plain-text PII storing for pilot. 
2 — Data model (super-big Supabase schema) 
Below is full Postgres DDL to implement in scripts/migrate_supabase.sql. It includes 
schools, classes, students (PII), teachers, attendance, plans, audit logs, exports, and usage 
counters. 
Before you run destructive SQL: BACKUP the database. Use pg_dump. I include 
DELETE/clear commands later, but backup first. -- scripts/migrate_supabase.sql -- Supabase/Postgres schema for Attendance App (MVP plain-text PII) -- enable pgcrypto/gen_random if not present (Supabase has gen_random_uuid) 
CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- Schools 
CREATE TABLE IF NOT EXISTS schools ( 
id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
slug text UNIQUE NOT NULL, 
name text NOT NULL, 
plan_code text NOT NULL DEFAULT 'FREE', -- FREE | PRO 
created_at timestamptz NOT NULL DEFAULT now(), 
updated_at timestamptz NOT NULL DEFAULT now() 
); -- Classes (Form 1A, Form 2B etc) 
CREATE TABLE IF NOT EXISTS classes ( 
id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE, 
name text NOT NULL, 
level text, 
created_at timestamptz NOT NULL DEFAULT now(), 
updated_at timestamptz NOT NULL DEFAULT now() 
); -- Teachers (cloud record) 
CREATE TABLE IF NOT EXISTS teachers ( 
id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
teacher_code text UNIQUE NOT NULL, -- opaque id used by clients 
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
  student_code text UNIQUE NOT NULL, -- client-side opaque id 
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
 -- Attendance (non-PII identifiers + PII via student_code mapping if needed) 
CREATE TABLE IF NOT EXISTS attendance ( 
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE, 
  class_id uuid, 
  student_code text NOT NULL, -- join with students.student_code 
  teacher_code text NOT NULL, -- teacher who marked 
  date date NOT NULL, 
  status text NOT NULL, -- PRESENT | ABSENT | LATE | EXCUSED 
  note text, -- optional note (non-sensitive) 
  local_updated_at timestamptz, -- client-sent timestamp 
  server_updated_at timestamptz NOT NULL DEFAULT now(), 
  created_at timestamptz NOT NULL DEFAULT now() 
); 
 -- Plan events / Billing (basic) 
CREATE TABLE IF NOT EXISTS plan_events ( 
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE, 
  plan_code text NOT NULL, 
  processed boolean DEFAULT false, 
  created_at timestamptz NOT NULL DEFAULT now() 
); 
 
-- Audit logs (cloud) 
CREATE TABLE IF NOT EXISTS audit_logs ( 
id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
school_id uuid, 
actor text, -- teacher_code | admin | system 
action text, -- e.g., 
attendance_mark|attendance_override|teacher_approve|student_create|rotation 
details jsonb, 
created_at timestamptz NOT NULL DEFAULT now() 
); -- Exports / CSV jobs 
CREATE TABLE IF NOT EXISTS csv_exports ( 
id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE, 
class_id uuid, 
date_from date, 
date_to date, 
status text NOT NULL DEFAULT 'PENDING', -- PENDING|READY|FAILED 
file_path text, 
created_at timestamptz NOT NULL DEFAULT now() 
); -- Indexes for performance 
CREATE INDEX IF NOT EXISTS idx_attendance_school_date ON attendance (school_id, 
date); 
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance (student_code, 
date); 
CREATE INDEX IF NOT EXISTS idx_students_school_class ON students (school_id, class_id); 
CREATE INDEX IF NOT EXISTS idx_teachers_school ON teachers (school_id); 
Notes about this schema 
● students contains plaintext PII for MVP per your decision — first_name, last_name, 
dob, parent_phone. 
● student_code is the id clients use; local SQLite maps student_code to local PII as 
well. 
● audit_logs capture every sensitive operation (we'll show how to clear them safely 
later). 
● plan_events and csv_exports are placeholders for usage limits and exports. 
3 — Local DB (SQLite) schema (headteacher/local device) 
Local DB maintains full PII and is authoritative when offline. Use index.db (sqlite) on device. 
This schema is tuned for speed and minimal storage. -- local_sqlite_schema.sql 
PRAGMA foreign_keys = ON; -- Local device config and owner 
CREATE TABLE IF NOT EXISTS device_info ( 
id TEXT PRIMARY KEY, 
device_name TEXT, 
school_id TEXT, 
headteacher_name TEXT, 
headteacher_email TEXT, 
created_at TEXT DEFAULT CURRENT_TIMESTAMP 
); -- Local teachers (PII local-side) 
CREATE TABLE IF NOT EXISTS local_teachers ( 
id TEXT PRIMARY KEY, 
teacher_code TEXT UNIQUE, 
full_name TEXT, 
email TEXT, 
phone TEXT, 
role TEXT, 
approved INTEGER DEFAULT 0, 
created_at TEXT DEFAULT CURRENT_TIMESTAMP 
); -- Local classes 
CREATE TABLE IF NOT EXISTS local_classes ( 
id TEXT PRIMARY KEY, 
class_code TEXT UNIQUE, 
name TEXT, 
level TEXT, 
created_at TEXT DEFAULT CURRENT_TIMESTAMP 
); -- Local students with full PII 
CREATE TABLE IF NOT EXISTS local_students ( 
id TEXT PRIMARY KEY, 
student_code TEXT UNIQUE, 
  first_name TEXT, 
  last_name TEXT, 
  dob TEXT, 
  gender TEXT, 
  parent_phone TEXT, 
  class_code TEXT, 
  active INTEGER DEFAULT 1, 
  created_at TEXT DEFAULT CURRENT_TIMESTAMP 
); 
 -- Local attendance with sync metadata 
CREATE TABLE IF NOT EXISTS local_attendance ( 
  id TEXT PRIMARY KEY, 
  student_code TEXT, 
  teacher_code TEXT, 
  class_code TEXT, 
  date TEXT, 
  status TEXT, 
  note TEXT, 
  local_updated_at TEXT, 
  synced INTEGER DEFAULT 0, -- 0 = needs upload, 1 = synced to cloud 
  server_id TEXT, -- populated when cloud row created 
  created_at TEXT DEFAULT CURRENT_TIMESTAMP 
); 
 -- Local audit logs (kept compact) 
CREATE TABLE IF NOT EXISTS local_audit_logs ( 
  id TEXT PRIMARY KEY, 
  actor TEXT, 
  action TEXT, 
  details TEXT, 
  ts TEXT DEFAULT CURRENT_TIMESTAMP 
); 
 
Local design notes 
● synced flag controls which local attendance rows must be pushed during the next sync. 
● server_id gets updated when backend returns the cloud attendance id. 
● Keep local tables normalized: students reference class via class_code string (simpler 
cross-device). 
● Export/import of local DB is supported (download .db or JSON dump). 
 
4 — API endpoints (plain JS examples & payloads) 
All examples assume standard REST and JSON; use Bearer tokens or session cookies for auth. 
Authentication (basic) 
● POST /auth/login — login teacher/admin (returns JWT) 
○ Body: { "teacher_code":"tch-abc","password":"..." } 
● POST /auth/register-school — admin registers a new school with consent 
capture 
○ Body: { "name":"Greenfield 
High","slug":"greenfield-high","consent_signed": true, 
"consent_data": {"signed_by":"Headteacher 
Name","signed_at":"..."}} 
Schools 
● POST /schools create 
● GET /schools 
● PUT /schools/:id 
Classes 
● POST /classes { school_id, name, level } 
● GET /classes?school_id=... 
Teachers 
● POST /teachers register teacher cloud record 
○ Body (cloud): { "teacher_code":"tch-abc-123", 
"school_id":"...", "role":"teacher", "email":"..." } 
● POST /teachers/:teacher_code/approve (headteacher only) 
Students 
● POST /students create cloud student (PII) 
○ Body: { "student_code":"stu-001", "school_id":"...", 
"class_id":"...", "first_name":"Ama", "last_name":"Boateng", 
"dob":"2009-05-10", "parent_phone":"024..." } 
● GET /students?school_id=...&class_id=... 
● PUT /students/:student_code update 
Attendance 
● POST /attendance/mark (single) 
○ Body: 
{ 
} 
"school_id":"<uuid>", 
"class_id":"<uuid>", 
"teacher_code":"tch-abc-123", 
"student_code":"stu-001", 
"date":"2025-10-01", 
"status":"PRESENT", 
"note":"On time", 
"local_updated_at":"2025-10-01T08:12:00Z" 
● POST /attendance/mark/bulk (array of above objects). Server processes per item, 
returns array of statuses: success/conflict/error. 
● GET /attendance?school_id=&class_id=&date=YYYY-MM-DD read attendance 
rolls. 
Bulk re-encrypt / migration (MVP not encrypting but needed for key rotation 
future) 
● POST /admin/students/bulk-reencrypt — used only if performing rotation 
client-side and uploading new ciphertexts (MVP skip unless you implement encryption 
later). 
Reports / Exports 
● POST /backup/csv?class_id=&date_from=&date_to= → triggers export job, 
returns csv_exports job id 
Audit / Admin 
● GET /audit_logs?school_id=... (admin only) 
● DELETE /audit_logs?before=YYYY-MM-DD — use with care (see next section) 
5 — Migration & reset instructions (safe, step-by-step) 
A. Backup current data (MUST) 
1. Export Supabase DB: pg_dump --format=custom --file=backup_$(date 
+%F).dump $DATABASE_URL 
2. Download a copy of local index.db files from headteacher devices (ask users to 
export). 
B. Migration file 
● Place scripts/migrate_supabase.sql (above) in repo and run migration with your 
preferred tool (psql or supabase CLI). 
Example: 
# using psql 
psql $SUPABASE_DB_URL -f scripts/migrate_supabase.sql 
C. Reset / Clear audit logs (if desired) 
Warning: deleting audit logs removes history — only do this with explicit permission and after 
backups. -- Clear cloud audit logs (all) 
DELETE FROM audit_logs WHERE school_id = '<SCHOOL_UUID>'; -- or clear logs older than date: 
DELETE FROM audit_logs WHERE created_at < '2025-01-01'; 
D. Reinstall locally 
● Delete old index.db on the headteacher device (after backup). Recreate using 
local_sqlite_schema.sql. 
● Seed minimal data (school record, headteacher device info). 
● Push initial CSV (if migrating) or re-import students (use cloud GET /students to 
repopulate local). 
E. Re-sync process 
● On client start, if index.db is missing, prompt: Import from cloud (download 
students & classes via API) to seed local PII. 
● Sync strategy: Upload local unsynced attendance (synced=0) as bulk to POST 
/attendance/mark/bulk. On success update synced=1 and set server_id to 
returned cloud id. 
6 — Conflict resolution (explicit) 
● Use local_updated_at ISO8601 timestamps included in every attendance mark 
payload. 
● Server conflict rule (MVP): Last-writer-wins based on local_updated_at. 
○ If incoming local_updated_at > stored attendance local_updated_at then 
update and create an audit_logs entry showing previous value. 
○ Else respond 409 with current attendance payload. 
● Bulk uploads: server returns per-record result array (id, status: success|conflict|error, 
message). 
7 — Clearing audit logs & reindexing (how-to) 
If you want a fresh start for a school during reinstall: 
1. Backup audit_logs rows first to JSON: 
COPY ( 
SELECT * FROM audit_logs WHERE school_id = '<SCHOOL_UUID>' 
) TO '/tmp/audit_logs_school_<id>.json' (FORMAT json); 
(If using managed Supabase, export via SQL select and client script). 2. Then run: 
DELETE FROM audit_logs WHERE school_id = '<SCHOOL_UUID>'; 
3. Optionally re-seed an initial audit log entry: 
INSERT INTO audit_logs (school_id, actor, action, details) 
VALUES ('<SCHOOL_UUID>', 'system', 'audit_reset', '{"note":"fresh install","ts":"2025-10-01"}'); 
8 — Consent capture (must-do for MVP) 
Before onboarding any school: 
● Present a single-page consent form showing: 
○ what data will be collected (names, dob, phone) 
○ where it is stored (cloud Supabase, plain text) 
○ how long it will be retained (pilot duration) 
○ contact person for data removal 
○ checkbox + signature (name, role, date) 
Sample consent text (short) 
By signing this Consent, the school [name] authorizes [Your App Name] to store student and 
teacher records (including names, dates of birth and contact phone numbers) in the cloud 
database for the purpose of piloting the Attendance Management System. The School 
understands that during this pilot plaintext personal data will be stored in the cloud and accepts 
responsibility for providing consent for their students. [Headteacher name] — Signature: ______ 
Date: ______ 
Store consent record in database: 
CREATE TABLE IF NOT EXISTS consents ( 
id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
school_id uuid REFERENCES schools(id), 
signed_by text, 
signed_by_role text, 
signed_at timestamptz, 
file_url text, 
created_at timestamptz DEFAULT now() 
); 
9 — Security & operational notes 
● Use TLS everywhere (frontend ↔ backend ↔ Supabase). 
● Use short-lived JWTs for teacher sessions. 
● Enable Supabase Row Level Security (RLS) for read/write control once stable. 
● Backups: pg_dump scheduled nightly for cloud DB. 
● Logging: keep audit_logs as canonical action history — do not truncate without 
backup. 
● Monitor usage and plan limits (Free vs Pro) before enabling exports. 
10 — Next steps & deliverables I can generate for you 
right now 
Pick any of these and I will produce them immediately: 
1. migrate_supabase.sql file (I included content above — I can output a ready-to-copy 
file). 
2. local_sqlite_schema.sql file to create index.db. 
3. Express (plain JS) route templates for Stage 1 endpoints: POST /attendance/mark, 
POST /attendance/mark/bulk, GET /students, POST /students. 
4. README.md formatted for backend devs describing workflows, migration commands, 
and local setup scripts. 
5. Consent form text as a PDF-ready plain text and JSON record schema. 
11 — Final notes / recommendation (practical) 
● You made the right product decision: ship plain-text PII for pilot with explicit consent. 
This maximizes speed of validation. 
● Backup before destructive actions — never delete audit logs without an export. 
● Once pilot shows traction, implement encryption/envelope design (Phase 2) using the 
previous encryption plan we discussed — this will avoid redoing schema and allow safe 
revocation and rotation. 
Tell me which of the deliverables above you want me to produce right now (I can output the full 
migrate_supabase.sql, the local sqlite schema file, the Express route templates in plain 
JavaScript, or a professional README and consent form). I’ll generate it immediately. 