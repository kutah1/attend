�
�
 Attendance App — MVP Backend 
Description 
�
�
 Goal 
The MVP is a privacy-first attendance management system for schools. 
● Frontend: React.js web app, with local database (SQLite-like in browser, e.g. sql.js or 
IndexedDB). 
● Backend: Node.js (plain JavaScript, no TypeScript yet), Express REST API. 
● Cloud: Supabase (Postgres) for storing only non-PII identifiers and attendance 
records. 
The backend is designed so that personally identifying information (PII) (names, emails, 
phone numbers) is never sent to the server or cloud. Only codes (student_code, teacher_code, 
class_id, school_id) are transmitted. 
�
�
 Core Principles 
1. Local-first: All sensitive data (names, parent contacts, etc.) lives only in the local 
database on the headteacher’s device. 
2. Cloud sync (Supabase): The backend only syncs anonymized records (codes, 
statuses, timestamps). 
3. Conflict resolution: If multiple teachers mark the same student on the same day, the 
backend uses last-updated timestamp wins. Older data is rejected but logged. 
4. Headteacher approval: Teachers must be approved by a headteacher before they can 
mark attendance. 
5. Plans: 
○ Free plan: limited (1 class, 2 teachers, 1 headteacher, 1 CSV export/month). 
○ Pro plan: unlimited classes, teachers, exports. 
The backend enforces these limits. 
6. Auditability: Every conflict, approval, or override is logged in audit_logs. 
7. Rate limiting: Attendance marking is rate-limited to prevent spamming. 
8. Offline-friendliness: Teachers can record offline (locally), then sync later. 
�
�
 Data Model (Normalized, Non-PII) 
Stored in Supabase (Postgres). 
● Schools → id, slug, name, plan_code 
● Classes → id, school_id, name 
● Teachers_Cloud → teacher_code, school_id, role, approved (no name/email) 
● Students_Cloud → student_code, school_id, class_id (no name/dob) 
● Attendance → student_code, teacher_code, class_id, school_id, date, status, 
local_updated_at, server_updated_at 
● AuditLogs → school_id, actor, action, details, timestamp 
● PlanEvents → school_id, plan_code, processed, timestamp 
Locally (SQLite), headteacher’s device has full PII (name, dob, parentPhone, etc.), mapped to 
the student_code and teacher_code that are used in cloud sync. 
�
�
 MVP Features & Endpoints (Stage 1) 
1. Schools 
● POST /schools → create a school (slug + name). 
● GET /schools → list schools. 
2. Classes 
● POST /classes → create a class. 
● GET /classes?school_id=... → list classes for a school. 
3. Teachers 
● POST /teachers → register teacher with teacher_code (approved = false by 
default). 
● POST /teachers/:teacher_code/approve → headteacher approves teacher. 
4. Students 
● POST /students → register student_code mapping (cloud doesn’t know names). 
● GET /students?class_id=... → list students for a class (cloud view). 
5. Attendance 
● POST /attendance/mark → single student mark. 
○ Input: { school_id, class_id, student_code, teacher_code, 
date, status, local_updated_at } 
○ Server checks teacher approval, plan limits, and conflict resolution. 
● POST /attendance/mark/bulk → mark attendance for multiple students in one 
request. 
Conflict resolution logic 
1. If no existing record → insert. 
2. If existing record → compare timestamps. 
○ If incoming is newer → update & log overwrite. 
○ If incoming is older → reject & log conflict. 
3. Audit log records the decision. 
�
�
 Stage 2 — Reporting & Analytics 
● GET /reports/class/:class_id → attendance summary (daily/weekly/monthly). 
● GET /reports/student/:student_code → student history + % attendance. 
● GET /reports/teacher-leaderboard → ranking of teachers by completeness & 
accuracy. 
�
�
 Stage 3 — Backup & CSV Export 
● POST /backup/csv → generate CSV of attendance (free plan limited). 
● POST /backup/restore → restore attendance (only non-PII). 
● Headteacher also exports local SQLite DB manually for full backup. 
�
�
 Stage 4 — Plan Management 
● PUT /admin/plan/:school_id → update plan (free/pro). 
● Middleware enforces limits (classes, teachers, exports). 
�
�
 Stage 5 — Gamification 
● GET /gamification/teacher-leaderboard → teachers ranked. 
● GET /gamification/class/:id/charts → chart-ready data for frontend. 
�
�
 Privacy & Security 
● PII (names, contacts) never leaves the device. 
● Cloud only stores anonymized identifiers. 
● All sensitive backups are headteacher’s responsibility in MVP. Encryption can be added 
later. 
● Audit logs provide accountability for conflicts & overrides. 
● JWT tokens (or x-device-id) may be used for basic authentication. 
�
�
 MVP Deliverables 
At the end of the MVP, you will have: 
1. Backend REST API with endpoints above. 
2. Supabase schema (non-PII, normalized). 
3. Conflict resolver service to handle concurrent updates. 
4. Audit logs table capturing all changes. 
5. Postman collection with sample requests/responses. 
6. Tests (jest + supertest) for key endpoints. 
7. README with run instructions. 
✅
 In short: 
The MVP backend is a privacy-first sync service. It links the local SQLite (with PII) on the 
headteacher’s device to Supabase (non-PII) via a Node.js backend that enforces approvals, 
plan limits, and conflict resolution. Teachers can mark attendance offline, sync later, and the 
system ensures consistency with full audit trails. 
Would you like me to now rewrite this description as a formal prompt (like we did for the 
TypeScript spec), so you can hand it directly to another AI (Claude, Cursor, etc.) to start building 
the backend automatically? 
 
 Compare what you do at each phase to frontend requirement



 Then move into Errors.md to understand current errors of this backend