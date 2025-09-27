# Architectural Plan: Frontend-Backend Integration

This plan reframes the task from "connecting endpoints" to "architecting resilient, user-centric workflows." It is based on a systems-thinking approach that prioritizes the existing offline-first model, data integrity, and scalability.

## 1. Core Principle: Embrace the Offline-First Architecture

A thorough analysis reveals a sophisticated offline-first strategy using local services (`localStudentService.js`, etc.) and a `syncWorker.js`. This is the most critical system component.

**All new development will adhere to this pattern.** UI components will **NOT** call backend APIs directly. The correct data flow is:

`UI Component -> Local Service -> Local DB (SQLite) -> Sync Worker -> Backend API`

This ensures the UI remains fast and functional even with intermittent connectivity, and it centralizes all backend communication, conflict resolution, and error handling in the sync worker.

## 2. Phase 1: Build a Reusable Data Management Foundation

Instead of building separate UIs for teachers and students, we will create a generic, reusable **Entity Management Module**. This reduces code, enforces UI consistency, and accelerates future development (e.g., managing courses or non-teaching staff).

**A. Generic `EntityTable` Component:**
- **Props:** `columns`, `data`, `onEdit`, `onDelete`.
- **Functionality:** Renders data with sorting, filtering, and pagination hooks. The actual data fetching will be handled by the parent component.

**B. Generic `EntityForm` Component:**
- **Props:** `fields`, `initialData`, `onSubmit`.
- **Functionality:** Dynamically generates a form for creating or editing entities. It will handle local form state and validation.

**C. Local Data Services (`localTeacherService`, `localStudentService`):**
- **Action:** We will review and augment these services to ensure they expose simple CRUD methods (e.g., `addTeacher`, `getStudents`) that abstract away the local database interactions.

## 3. Phase 2: Implement Headteacher Workflows

With the foundation in place, we will assemble the specific management UIs. This phase focuses on the "how" – the intelligent handling of data relationships and user workflows.

**A. Teacher Management (`TeacherManagement.jsx`):**
- **Composition:** Use `EntityTable` and `EntityForm` to build the UI.
- **Data Integrity (Systems Thinking):**
    - The `onDelete` action will not just call `localTeacherService.delete()`.
    - It will first query the `localClassService` to check for dependencies (i.e., if the teacher is assigned to any classes).
    - If dependencies exist, the UI will present a confirmation dialog: "This teacher is assigned to 3 classes. Are you sure you want to proceed? This may require you to reassign those classes." This prevents orphaned data and forces consideration of downstream impacts.
- **State:** A `teacherStore` (Zustand) will be created. It will subscribe to data from `localTeacherService` to provide reactive updates to the UI.

**B. Student Management (`StudentManagement.jsx`):**
- **Composition:** Reuse the same `EntityTable` and `EntityForm`.
- **Workflow Efficiency (Systems Thinking):**
    - The "Add Student" form will include an optional, searchable dropdown to **assign the student to a class immediately upon creation**.
    - This requires the `StudentManagement` component to also fetch data from `localClassService`. This anticipates the user's next logical action and combines two steps into one.
- **State:** A `studentStore` will manage student data reactively.

## 4. Phase 3: Architecting for System-Wide Cohesion

**A. Unified State Management & Data Hydration:**
- **Action:** Create a unified `dataStore` that encapsulates the individual stores (teachers, students, classes).
- **On App Load:** The main `App.jsx` will trigger the `dataStore` to hydrate itself with essential data from all local services. This ensures data is available throughout the app without components needing to fetch it individually.

**B. Global Sync Status & Feedback:**
- **Action:** Enhance the existing `ServiceStatusContext` to be the single source of truth for UI feedback.
- **Integration:** The `syncWorker` will update this context with its state (e.g., `IDLE`, `SYNCING`, `ERROR`, `OFFLINE`).
- **UI Implementation:** A global `StatusBar` component will subscribe to this context and display the current sync status application-wide, giving the user constant, clear feedback on the state of their data.

This plan ensures we build a cohesive, robust, and scalable system, not just a collection of features. It respects the existing architecture and demonstrates foresight for future development needs.