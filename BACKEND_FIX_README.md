# Backend Fix Plan

This document outlines a systematic plan to address the critical errors and improve the stability of the backend application.

## 1. Problem Analysis

The backend is currently experiencing a critical failure during the database migration process, which prevents the application from starting. Additionally, there are concerns about data synchronization with Supabase and outdated documentation.

### 1.1. Critical Error

The primary error, as detailed in `Errors.md`, is a `TypeError [ERR_INVALID_MODULE_SPECIFIER]` originating from `backend2/config/migrations.js`. This error occurs when the application attempts to run the `20250925_add_password_hash.js` migration script. The root cause is an incorrect path format in a dynamic `import()` statement, which is not compatible with Node.js ES module resolution.

### 1.2. Other Issues

*   **Data Synchronization:** There are suspected inconsistencies in the data synchronization logic between the local database and Supabase, particularly concerning non-PII fields.
*   **Outdated Documentation:** The `POSTMAN.md` file is not up-to-date with the latest API endpoints and sample data.
*   **Architectural Concerns:** The current migration mechanism is fragile. A more robust solution is needed for long-term stability.

## 2. Proposed Solution

The proposed solution is a multi-phase approach to first resolve the critical error and then address the other outstanding issues.

### Phase 1: Critical Error Resolution

**Goal:** Resolve the critical migration error to get the application running.

**Steps:**

1.  **Analyze the migration script:** Examine `backend2/config/migrations.js` to pinpoint the exact line of code causing the error.
2.  **Fix the migration script import:** Modify `backend2/config/migrations.js` to correctly resolve the path for the dynamic import. This will be done by converting the file path to a `file://` URL using the `pathToFileURL` function from the `url` module.
3.  **Test the fix:** Run the application to ensure that the migration error is resolved and the server starts successfully.

### Phase 2: Data Sync Verification and Fix

**Goal:** Ensure all non-PII data is being synchronized correctly between the local database and Supabase.

**Steps:**

1.  **Analyze the data models:** Review `backend2/supabaseSchema.md` and the local models in `backend2/models` to understand the data schemas.
2.  **Analyze the synchronization logic:** Analyze the synchronization logic in `backend2/services/supabaseService.js` and other relevant files to identify which non-PII fields are not being synchronized correctly.
3.  **Fix Data Synchronization:** Implement the necessary code changes to ensure all required non-PII data is being synchronized correctly between the local database and Supabase.
4.  **Test the fix:** Run the database migrations to confirm that the initial error is resolved.

### Phase 3: Documentation Update

**Goal:** Update the `POSTMAN.md` file to reflect the current state of the API.

**Steps:**

1.  **Identify all API endpoints:** Review the backend code to identify all available API endpoints.
2.  **Document each endpoint:** For each endpoint, document the request method, URL, headers, and body parameters.
3.  **Provide sample data:** Include sample request and response data for each endpoint.

### Phase 4: Architectural Improvements

**Goal:** Improve the long-term stability and maintainability of the backend.

**Steps:**

*   **Robust Migrations:** Consider replacing the custom migration script with a well-established migration library (e.g., `node-pg-migrate`, `db-migrate`) to handle database schema changes more reliably.
*   **Automated Testing:** Implement a comprehensive suite of automated tests to catch regressions and ensure the stability of the application.

## 4. Architectural Improvements

**Goal:** Improve the long-term stability and maintainability of the backend.

**Recommendations:**

*   **Robust Migrations:** The current custom migration script is fragile and prone to errors. It is highly recommended to replace it with a well-established migration library such as `node-pg-migrate` or `db-migrate`. These libraries provide a more robust and reliable way to manage database schema changes, with features like automatic rollbacks and better error handling.

*   **Automated Testing:** The backend currently lacks a comprehensive suite of automated tests. Implementing a testing framework like Jest or Mocha, along with a library like Supertest for API testing, would significantly improve the stability of the application. Automated tests would help to catch regressions early, before they reach production, and would give developers more confidence when making changes to the codebase.

## 3. Execution Plan

The immediate priority is to execute **Phase 1** of the plan to resolve the critical migration error. Once the application is running, we will proceed with the subsequent phases.

