# Architect Plan: Adding Missing Endpoints

This document outlines the plan for adding missing `DELETE` and `PUT` endpoints to the backend, as well as other relevant endpoints.

## Analysis of Existing Endpoints

The following is a summary of the existing endpoints in the backend:

*   **`admin.js`**:
    *   `GET /admin/plan/:school_id`: Get plan information for a school.
    *   `PUT /admin/plan/:school_id`: Update a school's plan.
    *   `GET /admin/plans`: Get all available plans.
*   **`attendance.js`**:
    *   `POST /attendance/mark`: Mark attendance for a single student.
    *   `POST /attendance/mark/bulk`: Mark attendance for multiple students.
    *   `GET /attendance`: Get attendance records.
*   **`auth.js`**:
    *   `POST /auth/login`: Login a user.
    *   `GET /auth/verify`: Verify a token.
    *   `GET /auth/profile`: Get user profile.
    *   `POST /auth/change-password`: Change user password.
*   **`backup.js`**:
    *   `POST /backup/csv`: Export attendance data as CSV.
    *   `POST /backup/restore`: Import attendance data from CSV.
*   **`classes.js`**:
    *   `POST /classes`: Create a new class.
    *   `GET /classes`: Get all classes.
    *   `GET /classes/:id`: Get a specific class by ID.
*   **`gamification.js`**:
    *   `GET /gamification/teacher-leaderboard`: Get teacher leaderboard.
    *   `GET /gamification/class/:id/charts`: Get charts for a class.
*   **`health.js`**:
    *   `GET /health`: Health check.
*   **`reports.js`**:
    *   `GET /reports/class/:id`: Get attendance report for a class.
    *   `GET /reports/student/:id`: Get attendance report for a student.
*   **`schools.js`**:
    *   `POST /schools`: Create a new school.
    *   `GET /schools`: Get all schools.
    *   `GET /schools/:id`: Get a specific school by ID.
    *   `PUT /schools/:id`: Update a school.
*   **`students.js`**:
    *   `POST /students`: Create a new student.
    *   `GET /students`: Get all students.
    *   `GET /students/:id`: Get a specific student by ID.
*   **`sync.js`**:
    *   `POST /sync/push`: Trigger manual sync from local to cloud.
    *   `POST /sync/push/item`: Sync a single item to the cloud.
    *   `POST /sync/pull`: Trigger manual sync from cloud to local.
    *   `GET /sync/status`: Get sync status.
*   **`teachers.js`**:
    *   `POST /teachers`: Register a new teacher.
    *   `GET /teachers`: Get all teachers.
    *   `GET /teachers/:id`: Get a specific teacher by ID.
    *   `POST /teachers/:id/approve`: Approve a teacher.

## Missing Endpoints and Plan

Based on the analysis, here are the missing endpoints and the plan to add them.

*   **`schools.js`**:
    *   `DELETE /schools/:id`: Delete a school.
*   **`classes.js`**:
    *   `PUT /classes/:id`: Update a class.
    *   `DELETE /classes/:id`: Delete a class.
*   **`students.js`**:
    *   `PUT /students/:id`: Update a student.
    *   `DELETE /students/:id`: Delete a student.
*   **`teachers.js`**:
    *   `PUT /teachers/:id`: Update a teacher.
    *   `DELETE /teachers/:id`: Delete a teacher.
*   **`attendance.js`**:
    *   `PUT /attendance/:id`: Update an attendance record.
    *   `DELETE /attendance/:id`: Delete an attendance record.

## Implementation Details

For each new endpoint, I will:

1.  Add the route to the appropriate file in `backend2/routes`.
2.  Create a new controller function in the corresponding controller file in `backend2/controllers`.
3.  Implement the logic for the new endpoint in the controller function.
4.  Add authentication middleware (`requireAuth`) to the endpoints that require it.

## `POSTMAN.md` Updates

After implementing the new endpoints, I will update `POSTMAN.md` to include documentation for each new endpoint. This will include:

*   The endpoint URL and HTTP method.
*   A description of the endpoint's functionality.
*   The required request headers (e.g., `Authorization` for authenticated endpoints).
*   An example request body (for `PUT` and `POST` endpoints).
*   An example response body.
