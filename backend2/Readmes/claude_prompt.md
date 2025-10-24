You are a senior backend engineer tasked with restructuring a Node.js application. Your goal is to refactor the existing backend to perfectly align with the architecture, schemas, and workflows defined in the `GEMINI.md` file.

**Core Requirements:**

1.  **Adhere Strictly to `GEMINI.md`:** This file is your single source of truth. Do not deviate from the schemas, RLS policies, or workflows described.
2.  **Local SQLite Schema:** Ensure the local database schema is created and managed *only* by the `20251024000000_consolidated_local_schema.sql` migration file. Eliminate any other schema creation logic.
3.  **Cloud (PostgreSQL) Schema:** The backend should be prepared to interact with a PostgreSQL database that follows the schema and RLS policies outlined in `GEMINI.md`.
4.  **Sync and Queueing:** Implement the `attendance_queue_local` functionality, including the `retry_after` and `last_sync_attempt` logic for handling sync failures.
5.  **Document Management:** Implement the controllers and models for `documents_local` and `document_links_local`, ensuring the `entity_type` is handled correctly.
6.  **Concurrency:** Address and fix any `SQLITE_BUSY` errors by implementing a robust connection pool for SQLite.
7.  **System-Wide Analysis:** Before making any changes, perform a full analysis of the existing codebase to understand the connections between controllers, models, services, and configuration files.

**Your first step is to read the `GEMINI.md` file to fully understand the target architecture.**