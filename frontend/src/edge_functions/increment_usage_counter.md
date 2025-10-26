
    1 # Edge Function: increment_usage_counter
    2 
    3 ## Purpose
    4 This Edge Function is responsible for atomically incrementing various usage counters stored in the
      `usage_counters` table in the Supabase cloud. This is essential for billing, analytics, and enforcing usage
      limits.
    5
    6 ## Why it's needed
    7 *   **Atomic Operation:** Direct updates to counters from clients or other Edge Functions can lead to race
      conditions. This function ensures that increments are atomic, even with concurrent requests, maintaining data
      integrity.
    8 *   **Centralized Logic:** Provides a single, controlled entry point for updating usage metrics across the
      system.
    9 *   **RLS Bypass:** Updating usage counters might require `SUPABASE_SERVICE_ROLE_KEY` access to bypass RLS,
      ensuring it can always write to the `usage_counters` table regardless of the invoking user's permissions.
   10 *   **Performance:** Offloads the specific counter update logic, which might involve `upsert` or `update` with
      increments, to a dedicated serverless function.
   11
   12 ## How it interacts
   13 *   **Invoked by:**
   14     *   Other Edge Functions (e.g., `process-attendance_queue` after inserting attendance records,
      `generate-csv-report` after exporting a CSV).
   15     *   Potentially directly by client-side actions (e.g., when a new class is created, though current
      client-side `syncClasses` doesn't do this, it's a potential extension).
   16 *   **Input:** Receives a JSON payload containing `school_id`, `month_year` (to identify the specific counter
      record, e.g., '2025-10'), `counter_type` (e.g., `'csv_exports'`, `'classes_created'`, `'teachers_created'`,
      `'attendance_records_marked'`), and `increment_by` (default 1).
   17 *   **Output:** Returns a success/error status.
   18 *   **Modifies/Accesses Cloud Tables:** Creates or updates records in the `public.usage_counters` table.
   19
   20 ## Current Status
   21 Needs Implementation. This is a foundational function that several parts of the system will rely on.