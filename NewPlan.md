# New Project Plan: Cloud-First, Local-Enabled MVP for Attendance App

This plan outlines the architectural reset, data models, and operational guidelines for the attendance application, integrating the `Redesign.md` blueprint with existing system components. It specifically highlights how to implement key features by leveraging existing backend endpoints and addressing frontend needs within the constraint of an unchangeable Supabase schema.

## 1. High-Level Architecture
   Backend and frontend are well integrated with each service working analyze what is already implemented while working and 
   skip if already implemented but implemented when it is not implemented and within this scope, do not 
   go beyond the scope here.
*   **Clients:** React.js frontend (browser) and a headteacher device client with local SQLite (`index.db`) for offline operation.
*   **Backend:** Node.js (plain JavaScript) REST API, interacting with Supabase (Postgres). PII will be stored in plain text for the MVP, following explicit consent.
*   **Cloud DB:** Supabase Postgres as the canonical data store.
*   **Sync Model:** Clients write local changes to local SQLite; a sync service pushes changes to the backend in bulk. The backend resolves conflicts using a "last-writer-wins" strategy based on `local_updated_at`.
*   **Consent:** Signed consent is required for plain-text PII storage during the pilot.

## 2. Supabase (Postgres) Schema (UNCHANGEABLE)

The Supabase schema, as defined in `Redesign.md`, includes tables for schools, classes, teachers, students (with PII), attendance, plan events, audit logs, csv exports, and consents. This schema is **final and unchangeable**.

## 3. Local (SQLite) Schema for Headteacher Device

The local SQLite database (`index.db`) on the headteacher device will maintain full PII and act as the authoritative source when offline. This schema, as defined in `Redesign.md`, includes tables for device info, local teachers, local classes, local students (with full PII), local attendance (with sync metadata), and local audit logs.

## 4. Key API Endpoints

*   **Authentication:** `POST /auth/login`, `POST /auth/register-school`, `GET /auth/profile`, `POST /auth/change-password`.
*   **Management:** Standard CRUD for `/schools`, `/classes`, `/teachers`, `/students`. Specific GETs for classes/teachers/students by school/class ID. `POST /teachers/:teacher_code/approve`.
*   **Attendance:** `POST /attendance/mark` (single/bulk), `GET /attendance` (by class/date or student).
*   **Reports & Exports:** `GET /reports/class/:classId`, `GET /reports/student/:studentId`, `POST /backup/csv`.
*   **Plan Management:** `GET /admin/plan/:schoolId`, `GET /admin/plans`, `PUT /admin/plan/:schoolId`.
*   **Gamification:** `GET /gamification/teacher-leaderboard`, `GET /gamification/class/:classId/charts`.
*   **Synchronization:** `GET /sync/status`, `POST /sync/push`, `POST /sync/pull`, `POST /sync/push/item`.
*   **Audit & Admin:** `GET /audit_logs`, `DELETE /audit_logs`.

## 5. Core Features & Frontend/Backend Integration

This section details how to implement key features by leveraging existing backend endpoints and the defined schemas.

*   **User Authentication & Onboarding:**
    *   **Self-Service Teacher/Headteacher Signup:** While the backend currently supports admin-initiated teacher registration (`POST /teachers`), a self-service signup UI can be implemented on the frontend. This would involve a new frontend form that calls the existing `POST /teachers` endpoint (or a new, dedicated signup endpoint that internally uses `POST /teachers` with appropriate default values and approval flows). The existing `teachers` table schema is sufficient.
    *   **Change Password UI:** A dedicated UI component on the frontend (e.g., within `ProfilePage.jsx`) will utilize the existing `POST /auth/change-password` endpoint, providing a secure way for users to update their credentials.

*   **Attendance Management:**
    *   **Fast/Bulk Attendance Marking:** The frontend `AttendanceMarking` component can be enhanced to leverage the `POST /attendance/mark/bulk` endpoint. This allows teachers to mark attendance for an entire class efficiently, reducing manual effort. The backend is already equipped to handle this.

*   **Student Information Access (Teacher's End):**
    *   Teachers can view student rosters and individual student details directly from their dashboard. The frontend can integrate with `GET /students?class_id={{classId}}` to display a list of students within a class, and `GET /students/{{studentId}}` to show detailed student profiles. This provides teachers with immediate access to relevant student information without leaving their workflow.

*   **Reporting & Analytics:**
    *   The frontend `AttendanceReports` component (for headteachers) and `ClassGamificationCharts` (for teachers) will fully utilize the `GET /reports/class/:classId`, `GET /reports/student/:studentId`, `GET /gamification/teacher-leaderboard`, and `GET /gamification/class/:classId/charts` endpoints to provide comprehensive insights into attendance and performance.

*   **Data Synchronization:**
    *   The core synchronization logic will leverage the `/sync` endpoints (`GET /sync/status`, `POST /sync/push`, `POST /sync/pull`, `POST /sync/push/item`) to ensure seamless data flow between the client's local SQLite and the Supabase cloud database, supporting offline operations and data consistency.

*   **Backup & Restore:**
    *   The `BackupManagement` component on the frontend will utilize `POST /backup/csv` for exporting attendance data and `POST /backup/restore` for importing, providing robust data management capabilities.

## 6. Backend Enhancements, Schema Benefits & Real-World Impact

This section outlines key backend improvements and highlights how the existing schema contributes to the core objectives of efficiency, accuracy, speed, accountability, client happiness, and problem-solving.

*   **6.1. Backend Improvements for Efficiency, Accuracy & Speed:**
    *   **Robust Data Validation & Sanitization:** Implementing comprehensive server-side validation using Joi (already present in `backend2/package.json`) for all incoming API requests. This ensures data integrity at the entry point, preventing malformed or malicious data from reaching the database.
        *   *Real-World Impact:* Directly contributes to **accuracy** of records and reports, enhances **accountability** by ensuring valid data, and reduces errors, leading to more reliable system operation and **client happiness**.
    *   **API Rate Limiting:** Implementing rate limiting on critical and resource-intensive endpoints.
        *   *Real-World Impact:* Protects the backend from abuse (e.g., brute-force attacks, excessive requests), ensuring consistent **speed** and **availability** for legitimate users. This enhances **client happiness** by providing a stable and responsive service.
    *   **Enhanced Logging & Monitoring:** Utilizing Winston (already present) for detailed application logging (errors, performance metrics, security events) beyond just audit logs. Integration with external monitoring tools will provide real-time insights.
        *   *Real-World Impact:* Enables proactive identification and rapid resolution of issues, significantly improving system **reliability** and **speed**. Provides crucial data for **accountability** and debugging, leading to faster **problem-solving** and reduced downtime.
    *   **Optimized Database Queries:** Continuously reviewing and optimizing Sequelize queries for performance, especially for complex reports and bulk data operations.
        *   *Real-World Impact:* Ensures rapid data retrieval and processing, directly impacting the **speed** of frontend operations (e.g., loading dashboards, generating reports). This enhances **client happiness** through a responsive and efficient application.
    *   **Background Processing for Heavy Tasks:** Offloading long-running tasks (e.g., large CSV exports, complex report generation, bulk data synchronization) to background jobs.
        *   *Real-World Impact:* Keeps API responses fast and the frontend responsive, improving overall system **efficiency** and **user experience**. Users can continue working uninterrupted while heavy tasks complete, contributing significantly to **client happiness**.
    *   **Security Hardening:** Beyond JWTs for authentication and Supabase Row Level Security (RLS), implementing additional security best practices such as input sanitization, secure configuration management, and regular dependency vulnerability scanning.
        *   *Real-World Impact:* Protects sensitive PII, maintains data **accuracy** and **integrity**, and builds strong **client trust** and **accountability** in data handling, mitigating risks.

*   **6.2. Schema Benefits for Real-World Use Cases:**
    *   **Opaque Identifiers (`student_code`, `teacher_code`):** The use of these unique, non-PII identifiers across both local and cloud schemas is fundamental.
        *   *Real-World Impact:* Enhances **security** and **privacy** by abstracting direct PII from many operational contexts, while still allowing efficient and **accurate** data linking. Contributes to **accountability** by tracking actions via these stable codes.
    *   **`local_updated_at` in `attendance` table:** This timestamp is explicitly designed for the "last-writer-wins" conflict resolution strategy during synchronization.
        *   *Real-World Impact:* Ensures data **accuracy** and **integrity** during synchronization, especially in offline-first scenarios where multiple devices might update the same record. Reduces data loss and provides clear **accountability** for the most recent change. This is critical for **client happiness** by preventing data discrepancies.
    *   **`audit_logs` table:** This dedicated table captures every sensitive operation within the system.
        *   *Real-World Impact:* Provides a complete, immutable historical record of actions, essential for **accountability**, **security audits**, and rapid **problem-solving** by tracing changes and user activities. This builds **client trust** and ensures regulatory compliance.
    *   **`plan_events` and `csv_exports` tables:** These tables, even as initial placeholders, demonstrate foresight in managing system usage and data flow.
        *   *Real-World Impact:* Supports future business logic for **efficiency** in resource management (e.g., plan limits) and provides valuable data export capabilities for **client problem-solving** (e.g., integrating attendance data with other school management systems).

## 7. Frontend Gaps & Future Enhancements (Considerations within Fixed Schema)

*   **Dynamic Notifications:** Requires new API endpoints and frontend implementation. The current Supabase schema does not include a dedicated `notifications` table. This would be a future enhancement requiring schema additions.
*   **"Schedule Event" Functionality:** Requires new API endpoints and frontend implementation. The current Supabase schema does not include an `events` table. This would be a future enhancement requiring schema additions.
*   **Enhanced Search:** A unified `/search` API endpoint could be implemented to query existing `students`, `teachers`, and `classes` tables. This can be built on existing schema, enhancing **speed** and **efficiency** for users to find information, directly contributing to **client happiness**.
*   **Comprehensive Audit Log UI:** The existing `GET /audit_logs` endpoint can be enhanced with filtering, sorting, and pagination parameters to support a detailed UI. This can be built on existing schema, providing greater **accountability** and **problem-solving** capabilities for administrators.
*   **Real-time Updates:** Leverage Supabase's real-time subscriptions for critical data points like attendance and notifications to enhance user experience. This can be built on existing schema and Supabase features, significantly improving **speed** and **efficiency** of information flow, leading to higher **client happiness**.

## 8. Migration and Operational Notes

*   **Backup:** Essential before any destructive actions (Supabase `pg_dump`, local `index.db`). This ensures data **accuracy** and **accountability**.
*   **Migration:** The Supabase schema will be applied using `scripts/migrate_supabase.sql`. This is a critical step for system **reliability**.
*   **Local Reinstallation:** Delete old `index.db`, recreate with the local SQLite schema, re-seed/re-import data. This process ensures system **accuracy** and **consistency**.
*   **Sync Process:** Client-side logic to push unsynced local data to backend, updating `synced` flags and `server_id`. This is key for **efficiency** and **accuracy** in data flow.
*   **Security:** Implement TLS, short-lived JWTs, and Supabase Row Level Security (RLS). These measures are paramount for data **security** and **accountability**.
*   **Logging:** `audit_logs` are canonical; do not truncate without backup. This maintains **accountability** and aids **problem-solving**.
*   **Consent:** Crucial for PII handling in the MVP. This ensures legal **accountability** and **client trust**.

## 9. Proposed Next Deliverables

To facilitate immediate implementation, I recommend generating the following:

1.  **`migrate_supabase.sql` file:** For setting up the cloud database.
2.  **`local_sqlite_schema.sql` file:** For defining the local database structure.
3.  **`README.md` formatted for backend devs:** For development setup and migration guidance. This improves developer **efficiency** and **speed** in onboarding.