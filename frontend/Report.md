# Attendance App: Definitive System Report & Implementation Blueprint

## 1. Executive Summary

This is a comprehensive, end-to-end analysis of the attendance application, conducted by tracing user journeys to evaluate every layer of the system: from UI and navigation to the core architectural logic and database interactions.

The application's foundation is strong, but it is undermined by a series of critical disconnects between the UI, the client-side logic, and the server-authoritative architecture. The initial user experience is confusing, and core workflows are broken due to the client application incorrectly acting as a source of truth.

This definitive document details these multi-layer failures and provides a complete, phased implementation blueprint to build a robust, scalable, and maintainable application.

---

## 2. Corrected System Analysis (Current State)

This section details how the application functions in its current, implemented state.

*   **Local Database (`db.js`):** **Robust.** The Dexie schema is well-defined with appropriate tables and sync-tracking hooks.
*   **Authentication (`authStore.js`):** **Critical Flaw.** Implements a local-first authentication check, which is a major security and data consistency vulnerability. The server must be the only authority for logins.
*   **Data Synchronization (`syncService.js`):** **Incomplete.** The service only PUSHES local changes to the server. It lacks the critical PULL logic to receive updates from the cloud, leading to stale data across devices.
*   **Data Ingestion (Workflows):** **Broken.** Both the Teacher Signup and Headteacher CSV Import features write directly to the local database, bypassing the server and creating "ghost" data that is invisible to other users.

---

## 3. Architectural Blueprint

This section outlines the required architecture to fix the application's flaws, starting with the user's first interaction.

### 3.1. Phase 0: Unified & Role-Based Onboarding

The first-run experience must be seamless and logical. The current flow, which defaults to a Headteacher-only onboarding, is confusing and a dead-end for teachers.

1.  **Initial Navigation:** When the app starts with an empty database, it must navigate to a new, unified onboarding screen (`/role-selection`).
2.  **Role Selection UI:** This screen will present a simple choice: "I am a Headteacher (Setting up a new school)" or "I am a Teacher (Joining a school)".
3.  **Conditional Routing:**
    *   **Headteacher Path:** Selecting "Headteacher" will direct the user to the existing, multi-step onboarding flow at `/onboarding`. The `create-school-and-teacher` Edge Function associated with this flow will be preserved as it serves its specific purpose well.
    *   **Teacher Path:** Selecting "Teacher" will direct the user to a new, streamlined signup form at `/teacher-signup`.

### 3.2. The Functional Teacher Onboarding Workflow

This describes the end-to-end flow for the "Teacher Path" defined above.

1.  **Teacher Signup Form (`/teacher-signup`):** The new form will capture the teacher's Name, Email, Password, and a **School Code** (`schoolSlug`).
2.  **`request-teacher-join` Edge Function:** On submission, the client will call this new, dedicated cloud function. The function will validate the `schoolSlug`, create the user in `auth.users`, and create a corresponding record in the `teachers_cloud` table with `approved` set to `false`.
3.  **Headteacher Approval:** The Headteacher will see the pending teacher in their dashboard (populated by the sync service). Clicking "Approve" will call a new `approve-teacher` Edge Function, which sets `approved: true` on the server.
4.  **Global Sync:** Once approved, the updated teacher record will be synced down to all clients, including the teacher who just signed up, granting them full access.

---

## 4. Phased Implementation Plan

This is the actionable plan to execute the architectural blueprint.

**Phase 0: Unified Onboarding Experience**
*   **Task 1:** Create `RoleSelection.jsx` component for role choice.
*   **Task 2:** Update `App.jsx` to navigate to `/role-selection` on first run.
*   **Task 3:** Create `TeacherOnboarding.jsx` component with the required form fields.
*   **Task 4:** Implement the conditional routing from `RoleSelection.jsx` to the Headteacher and Teacher onboarding paths.

**Phase 1: Foundational Fixes (Authentication & Bi-Directional Sync)**
*   **Task 1:** Refactor `authStore.js` to enforce server-only authentication.
*   **Task 2:** Implement bi-directional (pull-then-push) sync logic in `syncService.js`.

**Phase 2: Teacher Onboarding Workflow (End-to-End Implementation)**
*   **Task 1:** Create and deploy the `request-teacher-join` Edge Function.
*   **Task 2:** Connect the `TeacherOnboarding.jsx` form to call the new function.
*   **Task 3:** Create and deploy the `approve-teacher` and `reject-teacher` Edge Functions and connect them to the `PendingApprovalsTab.jsx` UI.

**Phase 3: Data Integrity and UI Polish**
*   **Task 1:** Refactor the Headteacher CSV import in `Headteacher.jsx` to use the `import_staging_local` table.
*   **Task 2:** Fix the student table UI in `Headteacher.jsx` to correctly display the class name from `class_id`.
