# Gemini Agent Plan for Attendance App Refactoring

**Goal:** Implement a robust and consistent CSV import and synchronization flow for teachers, students, and classes, aligning with the "local write first, then cloud call" model, ensuring PII is handled securely, and resolving all identified errors.

**Core Principles:**
*   `db.js` (local schema) is immutable.
*   PII is stored locally in `db.teachers_local`, `db.students_local`, `db.classes`.
*   Cloud tables (`teachers_cloud`, `students_cloud`) do NOT store PII.
*   `import_staging_local` is disconnected from this flow and will not be used for PII lookup or staging.
*   All changes will be made to existing files unless a new file is explicitly required for a new feature.

---

## Phase 1: `SmartCSVImporter.jsx` - Local Write First (Confirmed Correct State)

**Status:** This component is already in the desired state based on previous modifications and tool feedback. It processes CSV data locally, writes it directly to `db.teachers_local`, `db.students_local`, or `db.classes` (including PII), and then triggers `syncService.syncAll()`.

**No further changes are needed in `SmartCSVImporter.jsx` at this stage.**

---

## Phase 2: Modify `syncService.js` to Push Data to Cloud (Removing PII)

**Goal:** Ensure `syncService` correctly pushes locally stored data to the cloud, removing PII before sending, and correctly merges data during pull operations.

### 2.1. Modify `syncService.js` (`pullAllTables` function)

**Issue:** The `pullAllTables` function currently attempts to retrieve PII from `db.import_staging_local` for new entities. This is incorrect as `import_staging_local` is disconnected from this flow.

**Proposed Change:** Remove the PII lookup logic from `db.import_staging_local` within the `pullAllTables` function. `pullAllTables` should only merge non-PII cloud data with the *already existing and PII-populated* local records.

### 2.2. Modify `syncService.js` (`syncTeachers`, `syncStudents`, `syncClasses` functions)

**Issue:** These functions need to be updated to take `needs_sync: 1` records from their respective local tables, remove PII, and then send the non-PII data to the appropriate Edge Functions.

**Proposed Change:**
*   **Remove `syncStagedImports` function:** This function is no longer needed as `SmartCSVImporter` directly writes to main tables.
*   **Update `syncTeachers`:**
    *   Filter `db.teachers_local` for records with `needs_sync: 1`.
    *   For each record, create a `syncData` object by removing PII (`first_name`, `last_name`, `email`) and local-only fields (`needs_sync`, `local_updated_at`, `server_updated_at`, `is_deleted`).
    *   Send this `syncData` to `process-smart-import.ts`.
*   **Update `syncStudents`:**
    *   Filter `db.students_local` for records with `needs_sync: 1`.
    *   For each record, create a `syncData` object by removing PII (`first_name`, `last_name`) and local-only fields.
    *   Send this `syncData` to `process-smart-import.ts` (for teacher-initiated) or `process-headteacher-student-import.ts` (for headteacher-initiated). This will require passing `importerRole` from the local record.
*   **Update `syncClasses`:**
    *   Filter `db.classes` for records with `needs_sync: 1`.
    *   For each record, create a `syncData` object by removing local-only fields.
    *   Send this `syncData` to `process-headteacher-class-import.ts`.

---

## Phase 3: Modify Edge Functions to Expect Non-PII Data from PUSH

**Goal:** Ensure Edge Functions correctly receive and process non-PII data from `syncService`.

### 3.1. Modify `process-smart-import.ts`

**Issue:** Currently expects `csvData` and `importerRole`. It needs to expect individual teacher/student records (non-PII) directly.

**Proposed Change:**
*   Modify the function to receive an array of `teacher` or `student` records (non-PII) directly.
*   Remove `csvData` parsing logic.
*   The `importerRole` will still be passed.

### 3.2. Modify `process-headteacher-student-import.ts`

**Issue:** Currently expects `csvData`. It needs to expect individual student records (non-PII) directly.

**Proposed Change:**
*   Modify the function to receive an array of `student` records (non-PII) directly.
*   Remove `csvData` parsing logic.

### 3.3. Modify `process-headteacher-class-import.ts`

**Issue:** Currently expects `csvData`. It needs to expect individual class records directly.

**Proposed Change:**
*   Modify the function to receive an array of `class` records directly.
*   Remove `csvData` parsing logic.

---

## Phase 4: Final Review and Testing

**Goal:** Ensure all components work together seamlessly and data flows correctly.

**Proposed Action:**
*   After implementing all changes, provide instructions for comprehensive testing of teacher, student, and class imports by both teachers and Headteachers.
