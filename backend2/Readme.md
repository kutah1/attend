�
�
 README.md — Attendance App MVP 
(Backend) 
�
�
 Project Goal 
Build an MVP Attendance Management System for schools, designed to be privacy-first, 
local-first, and cloud-ready. 
● Frontend: React.js (already provided) 
● Backend: Node.js + Express (JS) 
● Database: SQLite (normalized schema, local-first) 
● Cloud Sync: Supabase (encrypted sync, non-PII only in MVP) 
The goal is to allow schools to manage teachers, students, classes, and attendance with 
approval flows and conflict resolution. 
�
�
 Architecture 
● Local-first: Data is stored in SQLite3 on device. 
● Cloud sync: Supabase stores non-PII only. 
● Privacy: Teacher/headteacher PII remains local only. 
● Conflict resolution: Latest update wins, with audit logs. 
● Backup: Weekly CSV export/restore. 
�
�
 Repo Structure 
attendance-backend/ 
│── package.json 
│── server.js          
# Express app entry 
│── /config            
│   └── db.js 
│── /models            
│── /routes            
│── /controllers       
│── /services          
│── /tests             
│── README.md          
# DB + env configs 
# SQLite models (normalized) 
# Express routes 
# Business logic 
# Conflict resolution, sync 
# Unit tests 
# This file 
�
�
 Packages 
Install dependencies: 
npm install express sqlite3 dotenv cors nodemon 
npm install --save-dev jest supertest 
● express → API server 
● sqlite3 → local DB 
● dotenv → env vars 
● cors → cross-origin 
● nodemon → hot reload 
● jest + supertest → unit testing 
�
�
 Database Schema (Normalized) 
schools 
● id (PK) 
● name 
● plan_code 
● created_at 
classes 
● id (PK) 
● name 
● school_id (FK) 
teachers 
● id (PK) 
● teacher_code (unique) 
● role (teacher/headteacher) 
● school_id (FK) 
● approved (boolean, default false) 
students 
● id (PK) 
● student_code (unique) 
● class_id (FK) 
● school_id (FK) 
attendance 
● id (PK) 
● student_code (FK → students) 
● teacher_code (FK → teachers) 
● date 
● status (present/absent/late) 
● updated_at 
audit_logs 
● id (PK) 
● school_id (FK) 
● actor 
● action 
● details 
● timestamp 
�
�
 Stage Plan 
Stage 0 — Setup & Health Check 
● Initialize project with npm init. 
● Add server.js with /health endpoint returning { "status": "ok" }. 
● Output: Running API on localhost. 
Stage 1 — CRUD + Approval Workflow 
Entities: Schools, Classes, Teachers, Students 
● POST /schools → create school 
● GET /schools → list schools 
● POST /classes → create class 
● POST /teachers → register teacher (unapproved) 
● POST /teachers/:id/approve → headteacher approves teacher 
● POST /students → add student 
Sample Request (Teacher Registration) 
{ 
} 
"full_name": "Ama Boateng", 
"email": "ama@school.gh", 
"role": "teacher", 
"school_id": "123" 
Sample Response 
{ 
} 
"id": "t1", 
"teacher_code": "TCHR-001", 
"approved": false 
Stage 2 — Attendance Marking 
● POST /attendance/mark → mark one student 
● POST /attendance/mark/bulk → mark multiple students 
● GET /attendance?class_id=123&date=2025-09-20 → fetch attendance 
Conflict resolution: latest updated_at wins. Old record stored in audit_logs. 
Sample Bulk Request 
[ 
] 
{ "student_code": "stu1", "status": "present" }, 
{ "student_code": "stu2", "status": "absent" } 
Stage 3 — Reports & CSV Backup 
● GET /reports/class/:id?from=2025-09-01&to=2025-09-30 
● GET /reports/student/:id 
● POST /backup/csv?class_id=123 → export attendance 
● POST /backup/restore → import CSV 
Stage 4 — Plan Management 
● Free vs Pro plan limits enforced. 
● GET /admin/plan/:school_id 
● PUT /admin/plan/:school_id 
Stage 5 — Gamification & Analytics 
● GET /gamification/teacher-leaderboard?school_id=123 
● GET /gamification/class/:id/charts?period=month 
✅
 Acceptance Criteria 
● All CRUD operations functional. 
● Teachers inactive until headteacher approves. 
● Attendance conflicts resolved + logged. 
● CSV export/import works. 
● Reports return correct aggregates. 
● Unit tests ≥ 60% coverage. 
�
�
 Deliverables 
● Backend API (Node.js + Express + SQLite3) 
● Postman collection (all endpoints) 
● Jest test suite 
● Example CSV exports 
● Documentation in README.md 
�
�
 Testing 
Run tests: 
npm test 
Run dev server: 
npm run dev 
�
�
 This README is your AI playbook. 
Every time you need AI to help, just copy the relevant stage section into a prompt. Example: 
“Generate Express routes + controllers for Stage 1 (CRUD + Approval). Use SQLite3. Validate 
input. Provide sample JSON responses.”
