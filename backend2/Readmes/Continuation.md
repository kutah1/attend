�
�
 Attendance App MVP Backend — AI 
Build Guide 
�
�
 Mission 
You are an AI backend engineer. Your task is to build and extend a Node.js (JavaScript, not 
TypeScript) backend for the Attendance App MVP. 
● Frontend is React.js (mock data provided). 
● Backend is Express.js + Supabase. 
● Local client storage = SQLite/IndexedDB (PII stays local). 
● Supabase = normalized schema (non-PII only). 
● Must support offline-first sync and conflict resolution. 
Your job: follow this README step-by-step to generate working backend code, migrations, 
tests, and API docs. 
⚙
 Tech Stack 
● Node.js 18+ 
● Express.js 
● Supabase (@supabase/supabase-js) 
● dotenv 
● uuid 
● joi (validation) 
● winston or pino (logging) 
● express-rate-limit, helmet, cors, morgan (security/middleware) 
● jest + supertest (tests) 
 
�
�
 Folder Structure 
backend/ 
  .env
    index.js 
    server.js
    app.js 
    routes/ 
      schools.js 
      classes.js 
      teachers.js 
      students.js 
      attendance.js 
      reports.js 
      admin.js 
    controllers/ 
      schoolsController.js 
      attendanceController.js 
      teachersController.js 
      reportsController.js 
    services/ 
      supabaseService.js 
      conflictResolver.js 
      auditService.js 
      planService.js 
    validators/ 
      schemas.js 
    middlewares/ 
      auth.js 
      rateLimiter.js 
      errorHandler.js 
    utils/ 
      id.js 
      time.js 
    tests/ 
      unit/ 
      integration/ 
  scripts/ 
    migrate_supabase.sql 
  README.md  ← this file 
 
 
�
�
 Supabase Schema (Normalized, Non-PII Only) -- schools 
CREATE TABLE schools ( 
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
  slug text UNIQUE, 
  name text, 
  plan_code text DEFAULT 'free', 
  created_at timestamptz DEFAULT now() 
); 
 -- classes 
CREATE TABLE classes ( 
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE, 
  name text, 
  created_at timestamptz DEFAULT now() 
); 
 -- teachers 
CREATE TABLE teachers_cloud ( 
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
  teacher_code text UNIQUE, 
  school_id uuid REFERENCES schools(id), 
  role text, 
  approved boolean DEFAULT false, 
  created_at timestamptz DEFAULT now() 
); 
 -- students 
CREATE TABLE students ( 
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
  student_code text UNIQUE, 
  class_id uuid REFERENCES classes(id), 
  school_id uuid REFERENCES schools(id), 
  is_active boolean DEFAULT true, 
  created_at timestamptz DEFAULT now() 
); 
 -- attendance 
CREATE TABLE attendance ( 
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
  school_id uuid, 
  class_id uuid, 
  student_code text, 
  teacher_code text, 
  date date, 
  status text, 
  local_updated_at timestamptz, 
  server_updated_at timestamptz DEFAULT now() 
); 
 -- plan events 
CREATE TABLE plan_events ( 
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
  school_id uuid REFERENCES schools(id), 
  plan_code text, 
  processed boolean DEFAULT false, 
  created_at timestamptz DEFAULT now() 
); 
 -- audit logs 
CREATE TABLE audit_logs ( 
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), 
  school_id uuid, 
  actor text, 
  action text, 
  details jsonb, 
  created_at timestamptz DEFAULT now() 
); 
 
 
�
�
 Stage-Wise Development 
Stage 0 — Setup 
● Create repo, scaffold folders, install deps. 
● Add /health endpoint → { status: "ok" }. 
Stage 1 — Core CRUD + Approval + Attendance 
● CRUD endpoints for schools, classes, students. 
● Teacher approval flow (POST /teachers/:id/approve). 
● Attendance marking (single + bulk). 
● ConflictResolver service: latest local_updated_at wins, else 409. 
● Write audit logs for all changes. 
Stage 2 — Reports 
● /reports/class/:id → summary by date. 
● /reports/student/:id → full history + percentage. 
Stage 3 — Backup / CSV 
● /backup/csv → export non-PII rows. 
● /backup/restore → restore from CSV (codes only). 
Stage 4 — Plans 
● /admin/plan/:school_id → update plan. 
● Middleware to enforce free vs pro. 
Stage 5 — Gamification 
● /gamification/teacher-leaderboard 
● /gamification/class/:id/charts 
�
�
 Example Requests 
POST /attendance/mark 
{ 
"school_id": "1111-aaaa", 
"class_id": "2222-bbbb", 
"teacher_code": "tch-abc-123", 
"student_code": "stu-001-2025", 
"date": "2025-09-20", 
"status": "PRESENT", 
"local_updated_at": "2025-09-20T08:30:00Z" 
} 
409 Conflict Response 
{ 
} 
"error": "conflict", 
"current": { 
"status": "ABSENT", 
"local_updated_at": "2025-09-20T08:00:00Z" 
} 
✅
 Acceptance Criteria 
● Endpoints match frontend mock data structure. 
● Supabase schema strictly followed. 
● All state changes logged in audit_logs. 
● Jest + Supertest tests cover CRUD, approval, attendance, conflict. 
● Postman collection provided. 
�
�
 Instruction for AI: 
Generate backend code step-by-step per stage. Always: 
● Validate input (joi). 
● Use supabaseService.js for all Supabase writes. 
● Apply conflict resolution rules. 
● Maintain 1:1 alignment with frontend mock data and schemas above.