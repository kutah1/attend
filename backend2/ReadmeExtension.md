📖 README.md — Attendance App (Integration Guide)
🎯 Purpose
This README documents how to integrate the React.js frontend (currently mock-data) with the Node.js backend (API-ready).
 It ensures that AIs/developers follow the phase plan without breaking the privacy-first architecture.

🏗 Current State
Backend (Node.js + Supabase)
Fully implemented CRUD, approval, attendance, conflict resolution, reporting.
Supabase schema enforces non-PII storage (student_code, teacher_code, etc).
Frontend (React.js)
UI components built with mock data (see Mock data and Package.json.pdf).
Not yet wired to backend.

🚀 Integration Plan
Phase 1 — Authentication Integration
Replace mock login with backend API:
POST /auth/login → backend issues JWT
Store token in local storage (short-lived, refresh if needed)
Create api/auth.js service for login/logout.
Add Authorization: Bearer <token> header to all requests.
✅ Output: working login, backend-secured routes

Phase 2 — Data Service Layer
Create api/client.js with:
Axios/fetch wrapper
Interceptors for auth + error handling
Replace mock fetches with:
/schools → fetch schools list
/classes → fetch classes
/teachers → register + approve teachers
/students → register students
/attendance/mark → mark attendance
✅ Output: UI now uses real backend data

Phase 3 — Offline-First Layer
Implement local IndexedDB service (db.js):
Tables: schools, classes, students, attendance, audit_logs_local.
When offline:
Writes → save locally with synced = false
Reads → serve from IndexedDB
Sync flag added per row (synced = true/false).
✅ Output: App works offline for marking attendance

Phase 4 — Sync Service
Create background sync worker (sync.js):
Periodically pushes unsynced local data → backend API
Pulls latest cloud changes → updates local IndexedDB
Conflict resolution:
Local record has local_updated_at
Backend enforces: newer timestamp wins; audit logs track overrides
✅ Output: Data syncs automatically when network returns

Phase 5 — UI Enhancements
Add Sync Status Indicator (🔄 syncing / ✅ synced / ❌ error)
Update Attendance Marking UI:
Fetch real student list from API
Create UI'S that have not been created to match backend needs
Save attendance locally → auto-sync later
Add proper error + loading states
✅ Output: Production-ready, offline-first frontend

⚙️ Environment Config
Create .env in frontend:
VITE_API_BASE_URL=http://localhost:3000
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

Update vite.config.js to load env vars.

🛡 Privacy Rules
PII (student names, teacher emails) stay in local IndexedDB.
Cloud (Supabase) stores only non-PII identifiers (student_code, teacher_code, etc).
Client backup = export IndexedDB (index.db or JSON dump).

✅ Deliverables per Phase
Phase 1: Login works against backend.
Phase 2: All UI CRUD + attendance use real backend API.
Phase 3: IndexedDB enabled, app works offline.
Phase 4: Sync runs in background; conflicts resolved.
Phase 5: UI polished with sync + error states.

🧪 Testing Checklist
Login with valid/invalid credentials
Mark attendance offline → syncs when online
Two teachers mark same student/date → conflict handled
CSV export works only within plan limits
Plan enforcement blocks extra classes/teachers on Free plan





✅ Safe Iteration Plan (Embedded)
This project must not restart from scratch. All iteration builds on top of this README.
1. README is Law
All changes must update README first.
Backend/frontend/schema stay aligned via README.
2. Schema Lock
Supabase schema defined here must not drift without migration.
If schema evolves → update scripts/migrate_supabase.sql and README.
3. Stage-Wise Iteration
Stage 1 = CRUD + Approval + Attendance
Stage 2 = Reporting
Stage 3 = CSV Export
Stage 4 = Plan Enforcement
Stage 5 = Gamification
Each stage → new endpoints + Postman examples + tests.
