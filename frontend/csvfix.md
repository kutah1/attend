  Phase 1: Schema Consistency (Student-related)
   * students_local vs. students_cloud: PII segregation is consistent.
   * import_staging_local: Correctly serves as a temporary holding area.

  Phase 2: Analyzing UI Inconsistency of Student Management UI to `db.js` (Revised for Direct Field Mapping)
   1. `student.name`: db.js has first_name/last_name.
       * Plan: useStudents hook combines first_name/last_name into fullName. UI displays student.fullName.
   2. `student.class`: db.js has class_id.
       * Plan: useStudents hook fetches class.name and adds as className. UI displays student.className.
   3. `student.rollNumber`: db.js lacks rollNumber.
       * Plan: UI displays student.student_code and refers to it as "Student Code" or "ID".

  Phase 3: Analyzing the *Entire Big Picture* of Disconnected CSV Import Logic (Revised with Headteacher 
  Auto-Approval and UI-to-DB Consistency)

  Current Flow for CSV Import:
   * TeacherCsvImport.jsx (teachers) stages data to db.import_staging_local with status: 'pending_sync'.
   * Headteacher.jsx (handleImportData) (Headteachers) also imports data.

  CRITICAL Disconnects (Re-evaluated):

   1. Missing Dedicated Edge Function for Teacher Imports: syncStagedImports calls process-staged-import (for
      onboarding). No Edge Function handles teacher-initiated imports requiring pending_approval. This breaks the
      teacher import workflow.
   2. Headteacher Auto-Approval Logic Not Reflected: Headteacher imports should be auto-approved (status: 'enrolled').
       The planned process-teacher-staged-import sets pending_approval, which is incorrect for Headteacher imports.
   3. `PendingApprovalsTab.jsx` will be empty for teacher imports: Teacher imports won't reach students_cloud for
      approval.
   4. `students_local` not populated by teacher imports: db.students_local won't receive teacher-imported students.
   5. PII Segregation Risk: Edge Functions must not insert PII into students_cloud.
   6. `class_id` Weak Validation: class_id is not strictly validated in TeacherCsvImport.jsx.

  Consolidated Plan (Revised and Final, with Headteacher Auto-Approval, Edge Function Code, and UI-to-DB 
  Consistency):

   1. Update `Headteacher.jsx` UI for Student Management:
       * Change table header "Roll Number" to "Student Code".
       * Display student.student_code.
       * Update search filter to target student.student_code.
   2. Modify `useStudents` hook (in `src/hooks/useDexie.js`):
       * Combine first_name/last_name into fullName.
       * Join class_id with db.classes for className.
   3. Update `Headteacher.jsx` UI (continued):
       * Display student.fullName and student.className.
       * Update search filter to target student.fullName, student.className, and student.student_code.
   4. CRITICAL: Implement NEW Edge Function: `process-teacher-staged-import.ts`
       * Purpose: Process teacher-initiated import_staging_local records. Insert into students_cloud with status:
         'pending_approval', without PII.
       * Code: (Provided previously, sets pending_approval).
   5. CRITICAL: Implement NEW Edge Function: `process-headteacher-staged-import.ts`
       * Purpose: Process Headteacher-initiated import_staging_local records. Insert into students_cloud with status:
          'enrolled' (auto-approved), without PII.
       * Code: (Provided previously, sets enrolled).
   6. CRITICAL: Modify `syncService.js` (`syncStagedImports`):
       * Invoke the correct Edge Function (process-teacher-staged-import or process-headteacher-staged-import) based
         on the created_by_role in the imp record.
   7. CRITICAL: Modify `TeacherCsvImport.jsx` and `Headteacher.jsx` (`handleImportData`):
       * Include user.role in the import_staging_local record as created_by_role.
   8. Enhance CSV Import Validation (`TeacherCsvImport.jsx` and `Headteacher.jsx` `handleImportData`):
       * Add class_id to requiredColumns/expectedStudentHeaders.

  Summary of Missing Components and Plan (Plan Mode - No Codebase Touching):

  A. For Staging UI (`PendingApprovalsTab.jsx`):
   1. Missing: Display of db.import_staging_local records (in pending_sync or error status) on the Headteacher's
      device.
       * Plan: Modify PendingApprovalsTab.jsx to fetch and display these local staged imports alongside cloud-pending
          approvals.
   2. Missing: Integration of other potential "awaiting approval" record types.
       * Plan: Conduct a broader search for other approval workflows in the codebase. If found, integrate them into a
          unified approval view.

  B. For Client-Side Sync to Edge Functions & Headteacher Progress UI:
   1. Missing: Real-time updates for the Headteacher when new student imports become pending_approval in the cloud.
       * Plan: Implement Supabase Realtime subscriptions in PendingApprovalsTab.jsx to students_cloud for
         pending_approval status changes.
   2. Missing: Dedicated UI to show sync progress/status specifically for the Headteacher's approval workflow.
       * Plan: Develop a UI component in Headteacher.jsx or PendingApprovalsTab.jsx to display sync status, new
         pending approvals, and feedback on approval actions.

  This revised plan directly addresses the "entire big picture" of disconnected logic, PII segregation, and field
  consistency for both teacher-initiated and Headteacher-initiated CSV imports, and ensures UI field names directly
  map to db.js fields.