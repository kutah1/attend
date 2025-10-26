Edge Function 5: `process_staged_import.md`

   * Purpose: Processes raw import data (students/teachers) pushed to the cloud. Its behavior varies by context:
       * Onboarding (Admin-favored): Directly inserts students as 'enrolled' and teachers as 'approved'.
       * Teacher-Initiated: Inserts students as 'pending_approval' for Headteacher review.
   * Why needed: Server-side processing, data validation, workflow enforcement (for pending_approval), and RLS
     bypass using SUPABASE_SERVICE_ROLE_KEY.
   * Interactions: Invoked by syncStagedImports() in syncService.js (teacher-initiated) or potentially an admin
     onboarding component. Input includes importId, schoolId, dataType, rawDataJson, and an optional context
     parameter. Outputs success/error. Modifies public.students_cloud or public.teachers_cloud.
   * Status: Partially Implemented (in edge.md). The existing code sets student status to 'enrolled', which is
     correct for admin onboarding but needs modification (or a separate function) for teacher-initiated imports to
     set 'pending_approval'.

    1 # Edge Function: process_staged_import
    2 
    3 ## Purpose
    4 This Edge Function processes raw import data (students or teachers) that has been staged locally and pushed to
      the cloud. Its behavior depends on the context of the import:
    5 *   **Onboarding Context (Admin-favored):** When invoked during the initial onboarding process (though
      `Onboarding.jsx` currently uses `create-school-and-teacher`), or by an admin for bulk initial setup, it
      directly inserts students with `status: 'enrolled'` and teachers with `approved: true`.
    6 *   **Teacher-Initiated Context:** When invoked as part of a teacher-initiated student import, it inserts
      students into `students_cloud` with `status: 'pending_approval'`, awaiting Headteacher review.
    7 
    8 ## Why it's needed
    9 *   **Server-side Processing:** Handles the transformation and insertion of raw CSV data into structured cloud
      tables.
   10 *   **Data Validation:** Performs server-side validation of imported data before it enters the main system.
   11 *   **Workflow Enforcement:** Enforces the `pending_approval` workflow for teacher-initiated imports, ensuring
      data integrity and Headteacher oversight.
   12 *   **RLS Bypass:** Uses `SUPABASE_SERVICE_ROLE_KEY` to bypass RLS, allowing it to insert data into protected
      tables.
   13 
   14 ## How it interacts
   15 *   **Invoked by:**
   16     *   `syncStagedImports()` function within `syncService.js` (frontend), primarily for teacher-initiated
      imports.
   17     *   Potentially by an admin onboarding component (if `Onboarding.jsx` were to use it, or a similar admin
      tool).
   18 *   **Input:** Receives a JSON payload containing `importId`, `schoolId`, `dataType` (`'student'` or
      `'teacher'`), `rawDataJson`, and potentially a `context` or `source` parameter to differentiate between
      onboarding/admin and teacher-initiated imports.
   19 *   **Output:** Returns a success/error status.
   20 *   **Modifies/Accesses Cloud Tables:** Inserts into `public.students_cloud` or `public.teachers_cloud`.
   21
   22 ## Current Status
   23 Partially Implemented (in `edge.md`). The existing implementation sets student status to `'enrolled'`, which
      is appropriate for an admin-favored onboarding context but needs modification (or a separate function) for
      teacher-initiated imports to set `status: 'pending_approval'`.

  Edge Function 6: `create_school_and_teacher.md`

   * Purpose: This Edge Function is for initial onboarding, creating school and headteacher records in the cloud,
     and returning the school's secret_key.
   * Why needed: Ensures atomic, privileged setup of a new school and its administrator, involving complex logic and
      RLS bypass.
   * Interactions: Invoked by Onboarding.jsx. Input includes schoolName, schoolSlug, userId, email, firstName,
     lastName. Outputs success/error and the created school and teacher objects. Modifies public.schools and
     public.teachers_cloud.
   * Status: Needs Implementation (code not in edge.md, but invoked by Onboarding.jsx).

    1 # Edge Function: create_school_and_teacher
    2 
    3 ## Purpose
    4 This Edge Function is specifically designed for the initial onboarding process. It receives school and
      Headteacher details, creates the `school` record, and the initial `headteacher` record in the cloud database.
      It also generates and returns the `secret_key` for the school.
    5 
    6 ## Why it's needed
    7 *   **Atomic Setup:** Ensures that the creation of a new school and its primary administrator (Headteacher) is
      a single, atomic, and consistent operation on the server side.
    8 *   **Privileged Operation:** Creating new `school` and `teacher` records, especially with specific roles and
      generating a `secret_key`, requires elevated permissions, which the `SUPABASE_SERVICE_ROLE_KEY` provides.
    9 *   **Complex Logic:** May involve generating unique `teacher_code`s, `school_id`s, and the `secret_key`.
   10 *   **RLS Bypass:** Bypasses RLS to ensure the initial setup can proceed without pre-existing user
      permissions.
   11 
   12 ## How it interacts
   13 *   **Invoked by:** `Onboarding.jsx` (frontend).
   14 *   **Input:** Receives a JSON payload containing `schoolName`, `schoolSlug`, `userId` (of the newly created
      Supabase Auth user), `email`, `firstName`, `lastName`.
   15 *   **Output:** Returns a success/error status, and if successful, the created `school` and `teacher` objects
      (including the `secret_key`).
   16 *   **Modifies/Accesses Cloud Tables:** Inserts into `public.schools` and `public.teachers_cloud`.
   17 
   18 ## Current Status
   19 Needs Implementation (code not provided in `edge.md`, but invoked by `Onboarding.jsx`).

  Yes, these 6 distinct Edge Functions cover all identified server-side logic for the sync-to-cloud system.