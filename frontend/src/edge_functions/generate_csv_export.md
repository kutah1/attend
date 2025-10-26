
    1 # Edge Function: generate_csv_report
    2 
    3 ## Purpose
    4 This Edge Function handles the asynchronous generation of various CSV reports (e.g., attendance reports,
      student rosters, teacher lists). When a user initiates an export request from the frontend, this function
      queries the relevant cloud tables, formats the data into a CSV string, uploads the generated CSV file to
      Supabase Storage, and then records the file's metadata in the cloud `documents` table. It also invokes the
      `increment-usage-counter` function for `csv_exports`.
    5 
    6 ## Why it's needed
    7 *   **Asynchronous Processing:** Report generation can be a time-consuming task, especially for large
      datasets. Offloading this to an Edge Function prevents the client from freezing and allows the report to be
      generated in the background.
    8 *   **Server-side Data Access:** Accessing and querying large amounts of data directly from the cloud database
      is more efficient and secure on the server side.
    9 *   **Supabase Storage Integration:** Directly interacts with Supabase Storage to store the generated CSV
      files, centralizing file management.
   10 *   **Metadata Management:** Records metadata in the `documents` table, allowing the client to track generated
      reports and download them later.
   11 *   **Usage Tracking:** Integrates with `increment-usage-counter` for billing/analytics.
   12 *   **RLS Bypass:** May require `SUPABASE_SERVICE_ROLE_KEY` to access all necessary data for reports,
      regardless of the requesting user's RLS permissions.
   13 
   14 ## How it interacts
   15 *   **Invoked by:** Client-side export requests (e.g., `handleExport` in `Headteacher.jsx`).
      is more efficient and secure on the server side.
    9 *   **Supabase Storage Integration:** Directly interacts with Supabase Storage to store the generated CSV
      files, centralizing file management.
   10 *   **Metadata Management:** Records metadata in the `documents` table, allowing the client to track generated
      reports and download them later.
   11 *   **Usage Tracking:** Integrates with `increment-usage-counter` for billing/analytics.
   12 *   **RLS Bypass:** May require `SUPABASE_SERVICE_ROLE_KEY` to access all necessary data for reports,
      regardless of the requesting user's RLS permissions.
   13
   14 ## How it interacts
   13
   14 ## How it interacts
   14 ## How it interacts
   15 *   **Invoked by:** Client-side export requests (e.g., `handleExport` in `Headteacher.jsx`).
   15 *   **Invoked by:** Client-side export requests (e.g., `handleExport` in `Headteacher.jsx`).
   16 *   **Input:** Receives a JSON payload containing `school_id`, `report_type` (e.g., `'attendance_report'`,
      `'student_roster'`), `filters` (e.g., `class_id`, `date_range`), and `user_id` (for audit/permissions).
   17 *   **Output:** Returns a success/error status, and potentially the `document_id` of the newly created
      document.
   18 *   **Modifies/Accesses Cloud Tables:** Reads from `public.attendance`, `public.students_cloud`,
      `public.teachers_cloud`, `public.classes`. Inserts into `public.documents`.
   19 *   **Interacts with Supabase Services:** Supabase Storage (for uploading the CSV file).
   20 *   **Invokes:** `increment-usage-counter` (for `csv_exports`).
   21
   22 ## Current Status
   23 Needs Implementation. The client-side `handleExport` in `Headteacher.jsx` is already set up to trigger an
      export, which would ideally invoke this Edge Function