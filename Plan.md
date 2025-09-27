
# Plan to Fix Frontend-Backend Connectivity and Prioritize Attendance Marking

## 1. Executive Summary

This document outlines a plan to diagnose and fix the connectivity issues between the frontend and backend of the attendance management application. The highest priority is to ensure the "Marking Attendance" feature works smoothly and reliably.

The plan involves a detailed analysis of the existing codebase, a specific fix for the attendance feature, a comprehensive audit of the backend API, and updates to the project's documentation.

## 2. Priority 1: Fix Attendance Marking

The immediate priority is to fix the attendance marking functionality. Based on the initial code review, the root cause of the issue is likely a missing `class_id` in the payload when submitting attendance data from the frontend.

### Steps to Fix:

1.  **Update Frontend Service:**
    *   **File:** `frontend/src/services/attendanceService.js`
    *   **Action:** Modify the `markBulkAttendance` function to accept `class_id` as an argument and include it in the request body sent to the backend.

2.  **Update Frontend Component:**
    *   **File:** `frontend/src/components/AttendanceForm.jsx`
    *   **Action:** In the `handleSubmit` function, pass the `classId` (which is available from the URL params) to the `attendanceService.markBulkAttendance` function.

3.  **Verify Backend:**
    *   **File:** `backend2/controllers/attendanceController.js`
    *   **Action:** No changes are expected to be needed on the backend, as it already expects the `class_id`. However, we will add extra logging to confirm that the `class_id` is being received correctly after the frontend fix.

## 3. Backend Analysis and Endpoint Audit

A full audit of the backend API will be conducted to ensure all endpoints are logical, secure, and efficient.

### Key Areas of Focus:

*   **Authentication and Authorization:** Verify that all routes are properly protected and that users can only access data within their authorized scope (e.g., a teacher can only access their own school's data).
*   **Data Validation:** Ensure that all incoming data is properly validated to prevent invalid data from being saved to the database.
*   **Conflict Resolution:** Analyze the conflict resolution mechanism to ensure it correctly handles simultaneous updates from multiple clients.
*   **Auditing:** Confirm that all critical actions (e.g., creating, updating, deleting data) are being logged in the `audit_logs` table.

## 4. Supabase Sync Analysis

The synchronization of data between the local SQLite database and the Supabase cloud database is a critical feature. This analysis will ensure that the sync is working as expected.

### Key Areas of Focus:

*   **PII Data:** Verify that no Personally Identifiable Information (PII) is being synced to the Supabase `students_cloud` and `teachers_cloud` tables.
*   **Sync Triggers:** Analyze when and how the sync is triggered. Is it manual, automatic, or both?
*   **Conflict Handling during Sync:** Examine how conflicts are handled when pulling data from Supabase.
*   **Data Integrity:** Ensure that the data in the local database and the cloud database are consistent after a sync.

## 5. Postman Documentation Update

Accurate API documentation is essential for development and testing. The `POSTMAN.md` file will be updated to reflect the current state of the API.

### Actions:

1.  **Review all Endpoints:** Review every endpoint in the backend and compare it with the documentation in `POSTMAN.md`.
2.  **Update Endpoints:** Add any missing endpoints and update any existing endpoints that have changed.
3.  **Provide Example Requests and Responses:** For each endpoint, provide clear examples of requests and responses.

## 6. Testing and Verification

After the fix for the attendance marking is implemented, it will be thoroughly tested to ensure it is working correctly.

### Testing Steps:

1.  **Unit Tests:** Run the existing backend unit tests to ensure that the changes have not introduced any regressions.
2.  **Manual Testing:**
    *   Log in as a teacher.
    *   Navigate to the "Mark Attendance" page for a class.
    *   Mark attendance for several students.
    *   Submit the form and verify that a success message is displayed.
    *   Reload the page and verify that the attendance data is correctly pre-filled.
    *   Check the browser's developer console to ensure there are no errors.
    *   Check the backend server logs to confirm that the request was received and processed successfully.
3.  **Integration Testing:**
    *   Verify that the attendance data is correctly saved in the local SQLite database.
    *   Trigger a manual sync and verify that the data is correctly synced to the Supabase database.
