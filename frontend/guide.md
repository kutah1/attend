# End‑to‑end setup plan with rich detail and AI leverage

Below is a clear, staged plan of what to set up, how to do it, and where AI can speed you up. Follow it in order. Each stage includes concrete actions, commands/config, deliverables, and AI prompts you can reuse.

---

## Stage 1: Auth and RLS foundation

Short goal: Users’ JWTs carry school_id; DB policies auto‑enforce trial/freeze and per‑school isolation.

#### Setup

- **Create school row:**
  ```sql
  INSERT INTO public.schools (school_name, region, is_legit_customer, trial_expires_at)
  VALUES ('Pilot High', 'Greater Accra', false, now() + interval '14 days')
  RETURNING school_id;
  ```
- **Create admin user (server):**
  ```javascript
  import { createClient } from '@supabase/supabase-js'
  const supabaseAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

  await supabaseAdmin.auth.admin.createUser({
    email: 'headteacher@example.com',
    password: 'StrongPassword123',
    email_confirm: true,
    app_metadata: { school_id: 'PASTE-UUID' }
  })
  ```
- **Client environment:**
  - **.env (frontend):**
    - **VITE_SUPABASE_URL:** Your project URL
    - **VITE_SUPABASE_ANON_KEY:** Public anon key
  - **.env (backend/CLI):**
    - **SUPABASE_URL**
    - **SUPABASE_SERVICE_ROLE_KEY** (never expose to frontend)
- **Policies & helpers:** Ensure `current_school_id()` and policies from the clean rebuild are applied. RLS is ENABLED on all tables.

#### Tests

- **Happy‑path:** Log in as admin → insert student with `school_id = current_school_id()` → succeeds.
- **Freeze:** Set `is_legit_customer=false` and `trial_expires_at = now() - interval '1 day'` → reads/writes blocked.

#### AI leverage

- **Policy audits:** “Review these Postgres RLS policies for logic gaps and suggest improvements for multi‑tenant security.”
- **Admin scripts:** “Generate a Node.js CLI that creates school rows, admin users, and prints the login link.”

---

## Stage 2: Local privacy engine (PII stays on‑prem)

Short goal: Import roster CSV, generate tokens locally, store PII locally, push only anonymised data to cloud.

#### Setup

- **Local SQLite schema:**
  ```sql
  CREATE TABLE IF NOT EXISTS students_local (
    student_token TEXT PRIMARY KEY,
    local_id TEXT,
    full_name TEXT,
    class_token TEXT,
    status TEXT CHECK (status IN ('active','inactive')),
    effective_from DATE,
    effective_to DATE,
    attributes_hash TEXT
  );

  CREATE TABLE IF NOT EXISTS classes_local (
    class_token TEXT PRIMARY KEY,
    class_name TEXT
  );

  CREATE TABLE IF NOT EXISTS attendance_local (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_token TEXT,
    att_date DATE,
    period TEXT,
    status TEXT CHECK (status IN ('present','absent','late')),
    reason_code TEXT
  );
  ```
- **Tokenisation:**
  - **Salt derivation:** Generate a per‑school salt and store it only locally.
    - **salt.txt** created on first run (random 32 bytes, base64).
  - **Algorithm:** `student_token = SHA‑256(local_id || ":" || salt)`, `class_token = SHA‑256(class_name || ":" || salt)`.
- **Roster import flow:**
  1. **Read CSV** (local_id, full_name, class_name, …).
  2. **Generate tokens** with salt.
  3. **Upsert into students_local and classes_local.**
  4. **Compute attributes_hash** of the raw row (for change detection).

#### Deliverables

- **CLI or service:** `privacy-engine import-roster roster.csv`
- **Salt file:** `salt.txt` alongside local.db, with file permissions locked (0600).
- **Unit tests:** Token determinism and no PII in outgoing payloads.

#### AI leverage

- **Code scaffolding:** “Generate a Node script that reads a CSV, derives per‑school salt, produces deterministic SHA‑256 tokens, writes to SQLite, and returns a change summary.”
- **Validation schemas:** “Create a Yup schema for roster CSV rows with strict types and error messages.”

---

## Stage 3: Sync layer (local ←→ cloud)

Short goal: Push anonymised data up; optionally pull down anonymised deltas for reconciliation. Handle retries, conflicts, and logging.

#### Setup

- **Upstream sync (Local → Cloud):**
  - **Students push:** Extract minimal fields: `school_id = current_school_id() (from logged‑in session)`, `student_token`, `class_token`, `status`, `effective_from`, `effective_to`.
  - **Attendance push:** `school_id`, `student_token`, `att_date`, `period`, `status`, `reason_code`.
- **Transport & auth:**
  - Use Supabase client with the logged‑in user session to benefit from RLS.
  - Batch inserts in chunks (e.g., 500 rows).
- **Conflict strategy:**
  - Students: Upsert by `(school_id, student_token)`, prefer latest `effective_from`.
  - Attendance: Insert only; allow duplicates by unique key if needed (optional unique index: `(school_id, student_token, att_date, period)`).
- **Resilience:**
  - Retries with exponential backoff.
  - Local outbox table to queue unsynced changes.
  - Mark items as synced only after cloud confirms.

#### Deliverables

- **Service/CLI:** `sync up --students --attendance`
- **Outbox schema (local):**
  ```sql
  CREATE TABLE IF NOT EXISTS outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT CHECK (type IN ('student','attendance')),
    payload TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    attempts INTEGER DEFAULT 0,
    last_error TEXT
  );
  ```
- **Metrics:** Count of pending outbox items; last sync timestamp.

#### AI leverage

- **Retry and error patterns:** “Write a robust retry function with jitter for network calls, returning typed errors suitable for an outbox worker.”
- **Upsert SQL:** “Generate Postgres upsert for students_cloud with composite key (school_id, student_token), merging status and dates.”

---

## Stage 4: React UI and teacher workflow

Short goal: Teachers see names locally, mark attendance, and trigger anonymised sync seamlessly.

#### Setup

- **App modes:**
  - **Local mode:** Primary path. UI reads `students_local` for display; writes to `attendance_local`; kicks off background sync.
  - **Remote view (optional):** Shows summaries from cloud (tokens) mapped to local cache if present; otherwise anonymised.
- **Key screens:**
  - **Login:** Supabase Auth; store session.
  - **Roster import:** CSV upload → preview mismatches → import.
  - **Class view:** List of students by class_name (local), mark present/absent/late quickly, keyboard shortcuts, offline‑first.
  - **Sync status:** Simple banner or icon showing last sync and pending count.
  - **Trial state:** If frozen (cloud queries return 0), show graceful lock view with CTA to contact admin/pay.

#### Deliverables

- **Hooks/services:**
  - **useLocalDB:** IndexedDB or SQLite via WASM/electron; APIs: `getStudentsByClass`, `saveAttendance`, `getPendingOutbox`.
  - **useSync:** Background interval, manual “Sync now” button, error surface.
- **Guardrails:**
  - Prevent class view rendering until local roster present.
  - Attendance dedupe on the UI (prevent double taps per period).

#### AI leverage

- **Component generation:** “Generate a React component for bulk attendance marking with present/absent/late toggles and keyboard shortcuts.”
- **State machines:** “Create an XState machine for sync states: idle → running → success | error → retry.”

---

## Stage 5: Observability, billing hooks, and trials

Short goal: Know what’s happening, convert trials, keep things healthy.

#### Setup

- **DB triggers (notifications):**
  - Optional: Supabase Functions or Webhooks when `trial_expires_at` within 3 days → send email/SMS.
- **Admin dashboard (internal):**
  - **Schools table:** name, region, trial end, status, last sync.
  - **Usage:** students count, attendance rows this term.
  - **Actions:** Extend trial, mark paid (`is_legit_customer=true`).
- **Client telemetry (privacy‑safe):**
  - Logs: sync success/failure, counts only (no PII).
  - Error reporting: Sentry/LogRocket with redaction.

#### Deliverables

- **SQL view:** `school_usage_view` that aggregates per school:
  ```sql
  create or replace view public.school_usage_view as
  select s.school_id, s.school_name,
         count(distinct sc.student_token) as student_count,
         count(ac.id) as attendance_rows
  from public.schools s
  left join public.students_cloud sc using (school_id)
  left join public.attendance_cloud ac using (school_id)
  group by 1,2;
  ```
- **Conversion emails:** Templates that show real usage stats.

#### AI leverage

- **Email drafts:** “Write a persuasive renewal email using these metrics: {student_count}, {attendance_rows}, trial ends on {date}.”
- **Charts:** “Generate a Vega‑Lite spec for attendance trend by weekday.”

---

## Stage 6: Security, backups, and scale insurance

Short goal: Avoid surprises, be ready to grow cleanly.

#### Setup

- **Key management:**
  - **Local salt:** Store per‑school `salt.txt` with FS perms 0600. Offer a “rotate salt” workflow that re‑maps tokens locally and re‑pushes to cloud (rare).
- **Backups:**
  - **Cloud:** Enable PITR (point‑in‑time recovery) and offsite backup.
  - **Local:** Daily backup of local.db and salt.txt to an encrypted USB or school NAS.
- **Indexes & partitioning:**
  - Already indexed by `(school_id, att_date)`. At >10M rows, consider Postgres table partitioning by month and `school_id`.
- **Rate limiting:**
  - Throttle sync frequency per device (e.g., min 30s between runs).

#### Deliverables

- **Runbooks:** “Trial expired — what happens”, “Local DB corrupted — recovery steps”, “School migration — export/import.”
- **Health checks:** Simple endpoint or script verifying RLS, insert/select path, and disk space.

#### AI leverage

- **Runbook authoring:** “Create a concise runbook for restoring a local SQLite DB from backup and re‑establishing sync.”
- **Index review:** “Given these queries, suggest additional Postgres indexes, and justify each with estimated selectivity.”

---

## What to do next, concretely (48‑hour micro‑sprint)

- **Day 1 (done):** DB schema + RLS live.
- **Day 2:**
  - **Deliverables:** Privacy Engine CLI (import roster, create salt, write SQLite), basic unit tests.
  - **AI assist prompts:** “Generate a Node script to import CSV → SQLite with SHA‑256 tokens and a per‑school salt.”
- **Day 3:**
  - **Deliverables:** Sync up service with outbox + retries; first successful push to Supabase.
  - **AI assist prompts:** “Write a robust upsert for students_cloud with composite key and conflict handling.”
- **Day 4:**
  - **Deliverables:** React attendance screen (local mode), sync status indicator, trial lock screen.
  - **AI assist prompts:** “Create a React attendance grid with keyboard shortcuts and offline cache.”
- **Day 5:**
  - **Deliverables:** Admin internal dashboard (usage view + trial controls), trial reminder hook.

If you want, I can generate the Privacy Engine CLI (Node.js) skeleton next: folder structure, package.json, CSV import, tokenisation, SQLite writes, and a small test. That gives you a working Day 2 in one paste.






Got it — you want a **single, rich, self‑contained prompt** you can hand to another AI so it can do the “heavy lifting” of building out your system without you having to drip‑feed instructions.  

Here’s one you can copy‑paste — it’s written so the AI has all the context, requirements, and constraints in one go.

---

## **Master Prompt: School Attendance Platform Build**

> **Role:** You are an expert full‑stack engineer and architect with deep experience in:
> - Supabase (Postgres, RLS, Auth, Functions)
> - Local‑first privacy‑preserving apps (SQLite, tokenisation, offline sync)
> - React front‑ends with offline capability
> - Secure multi‑tenant SaaS design
> - Node.js/TypeScript backend services
> 
> Your task is to generate **production‑ready code, schema, and documentation** for a privacy‑first school attendance platform with trial/freeze monetisation logic.  
> The system must be **modular, scalable, and enforce privacy at the database level**.

---

### **System Overview**
- **Local Privacy Engine**: Runs on the school’s machine, stores full PII roster in SQLite, generates deterministic tokens for students/classes using a per‑school salt, strips PII before cloud sync.
- **Cloud Backend**: Supabase Postgres with:
  - `schools` table (trial/freeze flags)
  - `students_cloud` (anonymised)
  - `attendance_cloud` (anonymised)
  - `keys_issued` (optional audit)
- **Auth**: Supabase Auth with `school_id` in `app_metadata` of each user.  
  RLS policies use `current_school_id()` from JWT to enforce per‑school isolation and trial/freeze logic.
- **UI**: React app for teachers to:
  - Import roster CSV locally
  - View class lists with real names (from local DB)
  - Mark attendance offline
  - Sync anonymised data to cloud
  - Show trial status and lock screen if frozen

---

### **Core Requirements**

#### **1. Database**
- **Supabase schema**:
  - `schools`: `school_id` (UUID PK), `school_name`, `region`, `is_legit_customer` (bool), `trial_expires_at` (timestamptz), `status_reason`
  - `students_cloud`: composite PK `(school_id, student_token)`, `class_token`, `status`, `effective_from`, `effective_to`
  - `attendance_cloud`: PK `id`, FK `(school_id, student_token)`, `att_date`, `period`, `status`, `reason_code`
  - `keys_issued`: optional
- **Functions**:
  - `current_school_id()` → UUID from JWT
  - `school_has_access(sid)` → bool (paid OR trial active)
- **RLS Policies**:
  - Enable RLS on all tables
  - Allow SELECT/INSERT/UPDATE/DELETE only if `school_id = current_school_id()` AND `school_has_access(current_school_id())`
- **Indexes**: `(school_id, att_date)` on attendance, `(school_id, class_token)` on students

#### **2. Local Privacy Engine**
- **SQLite schema**:
  - `students_local`: `student_token`, `local_id`, `full_name`, `class_token`, `status`, `effective_from`, `effective_to`, `attributes_hash`
  - `classes_local`: `class_token`, `class_name`
  - `attendance_local`: `id`, `student_token`, `att_date`, `period`, `status`, `reason_code`
  - `outbox`: type, payload, attempts, last_error
- **Tokenisation**:
  - Per‑school salt file (`salt.txt`, 0600 perms)
  - `student_token = SHA256(local_id + ":" + salt)`
  - `class_token = SHA256(class_name + ":" + salt)`
- **Roster import CLI**:
  - Reads CSV, generates tokens, upserts into SQLite, computes `attributes_hash` for change detection

#### **3. Sync Layer**
- **Upstream**: Push anonymised students/attendance to Supabase using logged‑in user session
- **Conflict handling**: Upsert students by `(school_id, student_token)`, insert attendance with optional dedupe
- **Resilience**: Outbox pattern with retries and exponential backoff

#### **4. React UI**
- **Local mode**: Reads from SQLite, writes attendance locally, triggers sync
- **Remote mode** (optional): Reads anonymised cloud data, merges with local mapping if available
- **Screens**:
  - Login
  - Roster import
  - Class attendance view (bulk mark present/absent/late)
  - Sync status indicator
  - Trial lock screen

#### **5. Monetisation**
- Trial/freeze logic enforced entirely in DB via RLS
- Admin dashboard (internal) to:
  - View schools, usage stats
  - Extend trial or mark paid
  - See last sync timestamp

---

### **Deliverables**
1. **Supabase SQL migration**: All tables, functions, RLS policies, indexes
2. **Node.js Privacy Engine CLI**: CSV import, tokenisation, SQLite writes, outbox sync
3. **Sync service**: Push anonymised data to Supabase, handle retries
4. **React components**: Login, roster import, attendance marking, sync status, trial lock
5. **Admin dashboard**: Usage view, trial controls
6. **README**: Setup, environment variables, local/production run instructions

---

### **AI Output Expectations**
- Generate **complete, runnable code** for each deliverable
- Include **inline comments** explaining key logic
- Provide **test cases** for tokenisation and RLS enforcement
- Suggest **AI prompts** for generating marketing emails, renewal notices, and onboarding guides
- Optimise for **scalability** (multi‑tenant, partition‑ready schema) and **security** (no PII in cloud)

---

### **Style & Quality**
- Use TypeScript for Node/React code
- Follow clean architecture principles
- Keep functions small and testable
- Use environment variables for secrets
- Ensure code is production‑ready, not pseudocode

---

**Instruction to AI:**  
> Generate the full implementation in the order of deliverables. After each major section, output a short “Test Plan” so I can verify it works before moving on. Assume I have a fresh Supabase project and a local dev machine with Node.js installed.

---

If you hand this to a capable AI, it will have **all the context** to build the system end‑to‑end without you having to re‑explain the architecture.  

If you want, I can also prepare a **shorter “execution‑only” version** of this prompt that skips the explanations and just gives the AI the build orders — useful if you want it to start coding immediately without restating the background. Would you like me to make that condensed version too?