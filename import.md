 What to Alter/Further Develop (Potential Areas):
   1. PII Handling for Approved Imports:
       * The current mechanism for retrieving PII from import_staging_local after a student is approved in the cloud
          (syncService.js:syncApprovedStudents) assumes the import_staging_local record persists. Clarify the
         lifecycle of import_staging_local records. If they are deleted after cloud processing, consider introducing
          a more persistent local PII record (e.g., in students_local) that gets merged with the approved cloud
         data, ensuring PII is not lost.

   2. Attendance Queue Processing Edge Function:
       * Plan0.md describes an attendance_queue in the cloud and explicitly mentions "Supabase Edge Functions:
         Processing the JSON payload from the attendance_queue into individual records." A corresponding Edge
         Function (e.g., process-attendance-queue.ts) to consume these queue records and insert them into the main
         attendance table seems crucial but isn't explicitly listed in src/edge_functions/. This needs to be
         implemented.

   3. Synchronization Service Discrepancy:
       * You have localSyncService.js talking to a VITE_BACKEND_URL (default http://localhost:5000) and
         syncService.js talking directly to Supabase. Also, vite.config.js sets up a proxy from /api to
         http://localhost:3000. This setup needs clarification.
       * Recommendation: Decide if localSyncService is a temporary mechanism for local development with a separate
         backend, or if its functionality should be absorbed into syncService for direct Supabase interaction.
         Ensure consistency between VITE_BACKEND_URL and any proxy settings. If VITE_BACKEND_URL is indeed a
         separate backend, that backend's functionality (and its interaction with Supabase) is currently outside the
          scope of this frontend analysis but is relevant for the overall system.

   4. Usage Counters Frontend Integration:
       * While usage_counters exist in the schema and a increment_usage_counter function is defined in PostgreSQL,
         the frontend needs to integrate calls to trigger these increments. This would likely involve making RPC
         calls (Remote Procedure Calls) to Supabase's increment_usage_counter function via supabase.rpc() within
         relevant frontend actions (e.g., after a successful CSV export or when a new class/teacher is created).

   5. Documents and Document Links Workflow:
       * The schema includes documents_local and document_links_local, but the full frontend workflow for uploading
         files to Supabase Storage, recording metadata, and managing downloads needs to be implemented and verified.
          This would involve specific frontend components and likely calls to Supabase Storage APIs and an Edge
         Function for metadata handling.

   6. Supabase Realtime for Notifications:
       * Implement Supabase Realtime subscriptions (e.g., to students_cloud table changes where status becomes
         pending_approval) to provide instant notifications to Headteachers as new student import approvals are
         required. This will enhance the user experience by making the approval workflow more proactive.