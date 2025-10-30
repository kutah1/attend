# Approval Workflow Redesign Plan

## Problem Statement

The Headteacher's "Approval Tab" is not correctly displaying teachers awaiting approval, and there's a discrepancy in the `approved` status of imported teachers in the cloud. The current workflow relies on `db.teachers_local` for pending approvals, but the `approved` status is not consistently propagated from local imports to the cloud.

## Core Architectural Shift

The `db.import_staging_local` table will become the central source of truth for all pending approvals (teachers, students, classes). Its `status` field will dictate the approval workflow. The `syncService` will be responsible for processing these `import_staging_local` records and applying changes to the main data tables (`teachers_local`, `students_local`, `classes`), which then sync to the cloud.

## Detailed Workflow

### 1. Teacher Onboarding/Import (Client-side: `LocalCSVImporter.jsx`)

*   **Action:** Headteacher imports teacher data via CSV.
*   **Mechanism:** `LocalCSVImporter.jsx` parses the CSV.
*   **`db.import_staging_local` Entry:** A new record is added to `db.import_staging_local` with:
    *   `data_type`: e.g., `'local_teacher_data'`
    *   `status`: `'pending_sync'` (initial status for client-staged data)
    *   `raw_data_json`: Contains the parsed teacher data, with `approved: false` explicitly set for each teacher.
    *   `needs_sync`: `1`

### 2. Approval Tab Display (Client-side: `ApprovalTab.jsx`)

*   **Action:** Headteacher navigates to the "Approval Tab".
*   **Mechanism:** `ApprovalTab.jsx` will use a `useLiveQuery` hook to fetch records from `db.import_staging_local`.
*   **Filtering:** It will filter for records where:
    *   `data_type` is teacher-related (e.g., `'local_teacher_data'`, `'teacher'`).
    *   `status` is `'pending_sync'` (or a new `'pending_approval'` status, which we'll consider introducing later for clarity).
*   **Data Extraction:** For each matching `import_staging_local` record, `raw_data_json` will be parsed to extract individual teacher details (name, email, teacher code, etc.) for display.
*   **UI:** The tab will display a list of these pending teacher imports.

### 3. Headteacher Action (Approve/Reject) (Client-side: `ApprovalTab.jsx`)

*   **Action:** Headteacher clicks "Approve" or "Reject" for a pending teacher.
*   **Mechanism:** `ApprovalTab.jsx`'s `handleApprove` or `handleReject` functions are invoked.
*   **`db.import_staging_local` Update:** Instead of invoking an Edge Function directly, these handlers will:
    *   Update the `status` of the corresponding `import_staging_local` record to:
        *   `'approved_by_headteacher'` (for approval)
        *   `'rejected_by_headteacher'` (for rejection)
    *   Set `needs_sync`: `1` for this `import_staging_local` record.
    *   Update `local_updated_at`.

### 4. Sync Service Processing (Client-side: `syncService.js`)

*   **Action:** `syncService.syncAll()` runs (periodically or on demand).
*   **Mechanism:** `syncService.syncStagedImports()` is called.
*   **Filtering:** `syncStagedImports()` will now look for `import_staging_local` records with `status` as `'approved_by_headteacher'` or `'rejected_by_headteacher'`.
*   **Data Extraction:** For each such record, it will parse `raw_data_json` to get the teacher data.
*   **Edge Function Invocation:** It will invoke a *new* or *modified* Edge Function (e.g., `process-approval-action.ts`) with the teacher data and the action (approve/reject).
*   **`import_staging_local` Cleanup:** After successful processing by the Edge Function, the `import_staging_local` record's `status` will be updated to `'complete'` and `needs_sync` to `0`.

### 5. Edge Function for Approval/Rejection (Server-side: New/Modified Edge Function)

*   **Action:** Receives a request from `syncService.syncStagedImports()`.
*   **Mechanism:** This Edge Function (e.g., `process-approval-action.ts`) will:
    *   Receive the `import_staging_local` record's ID and the desired `approved` status (true/false).
    *   It will fetch the `raw_data_json` from `import_staging_local` (if needed, or receive the parsed data directly).
    *   It will update the `teachers_cloud` table's `approved` status for the corresponding teacher.
    *   It will return a success status.

### 6. Cloud Update & Local Data Update

*   **Cloud Update:** The Edge Function (Step 5) directly updates `teachers_cloud`.
*   **Local Data Update:** The `syncService.pullAllTables()` method will then pull these updated `teachers_cloud` records (with their new `approved` status) and update `db.teachers_local` accordingly. This ensures local consistency with the cloud.

### 7. Conflict Resolution Strategy

*   **`LocalCSVImporter`:** Explicitly sets `approved: false` for new teacher imports, preventing initial auto-approval.
*   **`process-local-imports.ts` (and other import Edge Functions):** Inserts/updates `teachers_cloud` with the `approved: false` status from the `raw_data_json`. This is the initial staging to the cloud.
*   **`syncService.pullAllTables()`:** When merging `cloudTeachers` into `db.teachers_local`, the `approved` status from `cloudTeacher` will always take precedence for non-PII fields, ensuring local `approved` status reflects the cloud.
*   **New Approval Edge Function:** Will explicitly set `approved: true` or `false` in `teachers_cloud` based on Headteacher action, overriding any previous state.

## Implementation Chunks

**Chunk 1: Modify `ApprovalTab.jsx`**

*   **Step 1.1: Rework Data Fetching:**
    *   Remove `import { useTeachers } from '../../../hooks/useDexie';`
    *   Remove `const allTeachers = useTeachers(schoolId);`
    *   Remove `const pendingTeachers = allTeachers?.filter(teacher => !teacher.approved) || [];`
    *   Add `import { useLiveQuery } from 'dexie-react-hooks';` and `import { db } from '../../../db';`
    *   Add `useLiveQuery` to fetch `db.import_staging_local` records for teacher imports with `status: 'pending_sync'`. We will also filter by `data_type` being teacher-related.
    *   Use `useMemo` to parse `raw_data_json` and format `pendingTeachers` for display, including the `importId` for each.
*   **Step 1.2: Update `handleApprove` and `handleReject`:**
    *   Modify these functions to update the `status` and `needs_sync` of the `import_staging_local` record directly in Dexie, instead of invoking Edge Functions.
*   **Step 1.3: Update `EditApprovalDialog`:**
    *   Ensure it receives the correct `import_staging_local` record data and its actions trigger the updated `handleApprove`/`handleReject`.

**Chunk 2: Modify `syncService.js`**

*   **Step 2.1: Enhance `syncStagedImports()`:**
    *   Add logic to identify `import_staging_local` records with `status: 'approved_by_headteacher'` or `'rejected_by_headteacher'`.
    *   For approved records, apply the `raw_data_json` to `db.teachers_local` (or `db.students_local`, `db.classes`) with the final `approved: true` status. This will involve parsing the `raw_data_json` and then `db.teachers_local.put()` or `db.teachers_local.bulkPut()`.
    *   For rejected records, simply mark the `import_staging_local` record as `complete` and potentially delete the corresponding teacher from `db.teachers_local` if it was a new entry (this might require more complex logic to determine if it was a new entry or an update).
    *   Mark the `import_staging_local` record as `complete` after processing.

**Chunk 3: Create New Edge Function `process-approval-action.ts`**

*   **Step 3.1: Create `process-approval-action.ts`:**
    *   This Edge Function will receive the `import_staging_local` record's ID and the desired `approved` status (true/false).
    *   It will fetch the `raw_data_json` from `import_staging_local` (if needed, or receive the parsed data directly).
    *   It will update the `teachers_cloud` table's `approved` status for the corresponding teacher.
    *   It will return a success status.