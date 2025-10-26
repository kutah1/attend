1 # Edge Function: handle_document_download
    2 
    3 ## Purpose
    4 This Edge Function provides a secure and access-controlled mechanism for clients to download documents (e.g.,
      generated CSV reports, imported PDFs) stored in Supabase Storage. Instead of directly exposing Storage URLs,
      clients request a temporary, signed URL from this function, which first verifies the user's permissions.
    5 
    6 ## Why it's needed
    7 *   **Access Control:** Supabase Storage RLS can be complex for dynamic, user-specific access. An Edge
      Function allows for granular, server-side validation of whether a specific user (from a specific school) is
      authorized to download a particular document.
    8 *   **Security:** Prevents direct access to Storage buckets and ensures that only authorized users can
      generate temporary download links.
    9 *   **Temporary Links:** Generates time-limited signed URLs, enhancing security by preventing permanent public
      access to private files.
   10 *   **Centralized Logic:** Consolidates the logic for generating signed URLs and permission checks.
   11 
   12 ## How it interacts
   13 *   **Invoked by:** Client-side requests to download a document (e.g., after a `generate-csv-report`
      completes, or from a document management UI).
   14 *   **Input:** Receives a JSON payload containing `document_id`, `user_id` (from Supabase Auth context), and
      `school_id`.
   15 *   **Output:** Returns a success/error status, and if successful, a temporary `signedUrl` for the document.
   16 *   **Modifies/Accesses Cloud Tables:** Reads from `public.documents` (to get file path, check `school_id`,
      etc.).
   17 *   **Interacts with Supabase Services:** Supabase Storage (to generate the signed URL).
   18 
   19 ## Current Status
   20 Needs Implementation. This function would be invoked by a client-side component that lists documents and
      provides a download action.