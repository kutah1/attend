# Rebuild.md: Attendance Management System Overview

This document provides a comprehensive overview of the Attendance Management System, detailing its architecture, core functionalities, technologies used, and API endpoints. It aims to serve as a foundational guide for understanding and further developing the application.

## Phase 1: Application Overview

### Purpose and Core Features
The Attendance Management System is a local-first application designed to streamline attendance tracking for schools. It supports various user roles (Teachers, Headteachers, and Admin) and offers a rich set of features:

*   **User Authentication & Authorization**: Secure login and role-based access control for teachers, headteachers, and administrators.
*   **School Management**: Creation and management of school profiles, including plan subscriptions.
*   **Teacher Management**: Registration, approval, and management of teachers within a school.
*   **Student Management**: Creation, updating, and tracking of student records.
*   **Class Management**: Organization of students into classes.
*   **Attendance Tracking**: Marking attendance for individual students or in bulk, with robust conflict resolution for data synchronization.
*   **Gamification**: Features like teacher leaderboards and class attendance charts to encourage engagement.
*   **Reporting**: Generation of various reports (class, student, dashboard summaries) and CSV export/import functionalities.
*   **Audit Logging**: Comprehensive logging of significant actions within the system for accountability and tracking.
*   **Offline Support & Cloud Synchronization**: Utilizes a local SQLite database for offline functionality and seamlessly synchronizes data with a Supabase cloud backend, including conflict resolution.
*   **Plan Management**: Different subscription tiers (Free,and Pro) with varying feature and usage limits.

### Key Technologies

The application is built using a Node.js backend and leverages the following key technologies:

*   **Backend Framework**: `Express.js` for building RESTful APIs.
*   **Database**: `SQLite3` for the local-first database, providing offline capabilities.
*   **Cloud Backend**: `Supabase` for cloud data storage, authentication, and real-time features.
*   **Authentication**: `jsonwebtoken` for JWT-based authentication and `bcrypt` for password hashing.
*   **Data Validation**: `uuid` for generating unique identifiers.
*   **Logging**: `winston` for structured logging.
*   **Middleware**: `body-parser`, `cors`, `helmet`, `express-rate-limit`, `morgan` for request handling, security, and rate limiting.
*   **Testing**: `Jest` and `Supertest` for unit and integration testing.
*   **Environment Management**: `dotenv` for managing environment variables.
*   **CSV Handling**: `csv-writer` for exporting and `csv-parse` for importing data.

## Phase 2: Architecture and Data Flow

### Local-first Approach with SQLite
The system prioritizes a local-first approach, meaning all data is initially stored and managed in a local SQLite database. This ensures the application remains fully functional even without an internet connection.

### Supabase Integration
Supabase serves as the cloud backend, providing a PostgreSQL database, authentication, and real-time capabilities. Data synchronization between the local SQLite database and Supabase is a core architectural component.

*   **Synchronization Mechanism**: The `supabaseService.js` and `conflictResolver.js` are responsible for managing data flow between local and cloud.
    *   **Push (Local to Cloud)**: Changes made locally are pushed to Supabase. This includes schools, classes, teachers, students, attendance records, audit logs, plan events, usage counters, and gamification data.
    *   **Pull (Cloud to Local)**: Data from Supabase is pulled down to the local SQLite database to ensure consistency.
    *   **Conflict Resolution**: The `conflictResolver.js` implements a "latest-update-wins" strategy for attendance records and other entities to handle discrepancies between local and cloud data. If timestamps are identical, the server version is preferred.
*   **Row Level Security (RLS)**: Supabase is configured with RLS on tables like `schools`, `teachers`, `students`, `classes`, `attendance`, `audit_logs`, and `headteachers` to enforce data access policies.
*   **Supabase Functions & Triggers**: Custom Supabase functions (`get_teacher_schools`, `get_headteacher_schools`) and triggers (`on_auth_user_created`, `on_teacher_deleted`, `on_headteacher_deleted`) are used to manage user authentication and data integrity in the cloud.

### API Structure (Controllers, Routes, Middleware)
The application follows a clear separation of concerns:

*   **Routes (`routes/`)**: Define the API endpoints and map them to corresponding controller functions.
*   **Middleware (`middleware/`)**: Intercepts requests for tasks like authentication (`auth.js`), authorization (`headteacherAuth.js`), plan-based access control (`plan.js`), and checking Supabase availability (`supabaseMiddleware.js`).
*   **Controllers (`controllers/`)**: Contain the business logic for handling incoming requests, interacting with services and models, and sending responses.
*   **Models (`models/`)**: Define the data structures and provide an interface for interacting with the local SQLite database (e.g., `Attendance.js`, `Student.js`, `Teacher.js`).
*   **Services (`services/`)**: Encapsulate complex business logic and integrations with external systems (e.g., `supabaseService.js`, `ReportService.js`, `GamificationService.js`).

### Essential Folder Structure
To further clarify the project's organization, here's a breakdown of the essential directories:

```
.
├── config/             # Database connection and migration scripts
├── controllers/        # Contains the core business logic for handling API requests
├── errors/             # Custom error definitions for consistent error handling
├── middleware/         # Intercepts requests for authentication, authorization, and other cross-cutting concerns
├── models/             # Defines data structures and methods for interacting with the local SQLite database
├── routes/             # Maps URL paths to controller functions, defining the API endpoints
├── services/           # Encapsulates complex business logic, external integrations, and utility functions
├── tests/              # Houses all unit and integration tests for the application
└── ...                 # Other project-level files (e.g., .env, package.json, main app files)
```

## Phase 3: Core Functionalities

### Authentication and Authorization
*   **User Roles**: Supports `teacher`, `headteacher`, and `admin` roles.
*   **Registration**: Teachers register and await approval. Headteachers can register and automatically create a school.
*   **Login**: Users log in with username (teacher code or email) and password.
*   **JWT**: JSON Web Tokens are used for session management and authentication.
*   **Password Management**: Includes functionalities for changing, forgetting, and resetting passwords.
*   **Middleware**: `requireAuth` verifies JWT tokens, `requireHeadteacher` and `requireTeacher` enforce role-based access, and `requireSchoolAccess` ensures users only access data within their assigned school.

### School Management
*   **Creation**: Schools can be created, typically by a headteacher during registration.
*   **Management**: Schools have a `plan_code` (e.g., 'FREE', 'BASIC', 'PRO', 'ENTERPRISE') which dictates feature and usage limits.
*   **Endpoints**:
    *   `POST /schools`: Create a new school.
    *   `GET /schools`: Get all schools.
    *   `GET /schools/:id`: Get a specific school by ID.
    *   `PUT /schools/:id`: Update a school's details.
    *   `DELETE /schools/:id`: Delete a school.

### Headteacher Management
*   **Registration**: Headteachers can register, which automatically creates a new school and links it to their account.
*   **Account Management**: Headteachers can manage their profile and the school they are associated with. For a complete real-world scenario, direct retrieval of a headteacher's profile by ID and deletion capabilities would also be desired.
*   **Teacher Approval**: Headteachers are responsible for approving new teacher registrations within their school.
*   **Endpoints**:
    *   `POST /headteacher/register`: Register a new headteacher and create a school.
    *   `POST /headteacher/login`: Login for headteachers.
    *   `PUT /headteacher/:id`: Update headteacher details.

### Teacher Management
*   **Registration**: Teachers can register, but require approval from a headteacher.
*   **Profile Management**: Teachers can update their own profile information.
*   **Endpoints**:
    *   `POST /teachers`: Register a new teacher (requires headteacher role).
    *   `GET /teachers`: Get all teachers (requires authentication).
    *   `GET /teachers/:id`: Get a specific teacher by ID (requires authentication).
    *   `POST /teachers/:id/approve`: Approve a teacher (requires headteacher role).
    *   `PUT /teachers/:id`: Update a teacher's details (teachers can update themselves, headteachers can update teachers in their school).
    *   `DELETE /teachers/:id`: Delete a teacher (requires headteacher role).

### Student Management
*   **Creation**: Students can be added to a school and assigned to classes.
*   **Tracking**: Student records include personal details and active status.
*   **Endpoints**:
    *   `POST /students`: Create a new student.
    *   `GET /students`: Get all students, with optional filters for school and class.
    *   `GET /students/:id`: Get a specific student by ID.
    *   `PUT /students/:id`: Update student details.
    *   `DELETE /students/:id`: Delete a student.

### Class Management
*   **Creation**: Classes can be created within a school.
*   **Organization**: Students can be assigned to classes.
*   **Endpoints**:
    *   `POST /classes`: Create a new class.
    *   `GET /classes`: Get all classes, with optional filters for school.
    *   `GET /classes/:id`: Get a specific class by ID.
    *   `PUT /classes/:id`: Update class details.
    *   `DELETE /classes/:id`: Delete a class.

### Attendance Tracking
*   **Marking**: Teachers can mark attendance for individual students or in bulk, specifying status (present, absent, late, excused) and notes.
*   **Conflict Resolution**: When marking attendance, `conflictResolver.js` ensures that the latest update takes precedence, handling potential discrepancies between local and cloud data.
*   **Usage Limits**: Attendance marking is subject to plan-based usage limits (`attendance_records_marked`).
*   **Endpoints**:
    *   `POST /attendance/mark`: Mark attendance for a single student.
    *   `POST /attendance/mark/bulk`: Mark attendance for multiple students.
    *   `GET /attendance`: Retrieve attendance records with various filters (class, date, student code).
    *   `PUT /attendance/:id`: Update an existing attendance record.
    *   `DELETE /attendance/:id`: Delete an attendance record.

### Gamification
*   **Teacher Leaderboard**: Ranks teachers based on their attendance marking performance.
*   **Class Charts**: Provides visual charts of attendance trends for classes over different periods.
*   **Plan-based Access**: Gamification features are typically available for 'pro' plan schools.
*   **Endpoints**:
    *   `GET /gamification/teacher-leaderboard`: Get the teacher leaderboard.
    *   `GET /gamification/class/:id/charts`: Get attendance charts for a specific class.

### Reporting
*   **Class Reports**: Detailed attendance reports for individual classes.
*   **Student Reports**: Individual attendance reports for students.
*   **Dashboard Summary**: Provides an overview of key metrics (total students, teachers, classes, today's attendance rate).
*   **CSV Export/Import**: Allows exporting attendance data to CSV and importing attendance data from CSV. CSV exports are subject to plan limits.
*   **Endpoints**:
    *   `GET /reports/class/:id`: Get a report for a specific class.
    *   `GET /reports/student/:id`: Get a report for a specific student.
    *   `GET /reports/dashboard-summary`: Get a summary for the dashboard.
    *   `GET /reports/export/csv`: Export attendance data to CSV.
    *   `POST /reports/import/csv`: Import attendance data from CSV.

### Audit Logging
*   **Tracking Actions**: Records significant user and system actions (e.g., creating a class, updating a teacher, marking attendance).
*   **Details**: Each log entry includes the actor, action, school ID, and detailed JSON payload.
*   **Synchronization**: Audit logs are asynchronously synced to Supabase.
*   **Endpoints**:
    *   `GET /audit`: Retrieve audit logs, with optional filters for school ID and action.

### Plan Management and Usage Tracking
*   **Plan Definitions**: `PlanService.js` defines various plans (Free, Basic, Pro, Enterprise) with specific limits on students, teachers, classes, and features.
*   **Usage Counters**: `usageCounterService.js` tracks usage for actions like `csv_exports`, `classes_created`, `teachers_created`, and `attendance_records_marked`.
*   **Limit Enforcement**: The system checks against these limits before allowing certain actions.
*   **Endpoints**:
    *   `GET /admin/plan/:school_id`: Get plan information for a school.
    *   `PUT /admin/plan/:school_id`: Update a school's plan.
    *   `GET /admin/plans`: Get details of all available plans.

## Phase 4: Endpoints Reference

This section lists the primary API endpoints, categorized by their functionality.

### Authentication & User Management
*   `POST /auth/register`: Register a new teacher.
*   `POST /auth/login`: Login for teachers and headteachers.
*   `GET /auth/verify`: Verify JWT token.
*   `POST /auth/logout`: Logout (client-side token removal).
*   `GET /auth/profile`: Get authenticated user's profile.
*   `PUT /auth/profile`: Update authenticated user's profile.
*   `POST /auth/change-password`: Change authenticated user's password.
*   `POST /auth/forgot-password`: Request password reset link.
*   `POST /auth/reset-password`: Reset password using a token.
*   `POST /auth/refresh-token`: Refresh an expired JWT token.

### Headteacher Specific
*   `POST /headteacherAuth/register`: Register a new headteacher (creates a school).
*   `POST /headteacherAuth/login`: Login for headteachers.
*   `GET /headteacher/:id`: **(Desired Addition)** Retrieve a specific headteacher's profile by ID.
*   `PUT /headteacher/:id`: Update headteacher details (requires headteacher role).
*   `DELETE /headteacher/:id`: **(Desired Addition)** Delete a headteacher by ID.

### Admin Specific
*   `GET /admin/plan/:school_id`: Get plan information for a school.
*   `PUT /admin/plan/:school_id`: Update a school's plan.
*   `GET /admin/plans`: Get all available plan details.

### Schools
*   `POST /schools`: Create a new school.
*   `GET /schools`: Get all schools.
*   `GET /schools/:id`: Get a specific school by ID.
*   `PUT /schools/:id`: Update a school.
*   `DELETE /schools/:id`: Delete a school.

### Teachers
*   `POST /teachers`: Register a new teacher (requires headteacher).
*   `GET /teachers`: Get all teachers.
*   `GET /teachers/:id`: Get a specific teacher by ID.
*   `POST /teachers/:id/approve`: Approve a teacher (requires headteacher).
*   `PUT /teachers/:id`: Update a teacher.
*   `DELETE /teachers/:id`: Delete a teacher (requires headteacher).

### Students
*   `POST /students`: Create a new student.
*   `GET /students`: Get all students (optional school_id, class_id filters).
*   `GET /students/:id`: Get a specific student by ID.
*   `PUT /students/:id`: Update a student.
*   `DELETE /students/:id`: Delete a student.

### Classes
*   `POST /classes`: Create a new class.
*   `GET /classes`: Get all classes (optional school_id filter).
*   `GET /classes/:id`: Get a specific class by ID.
*   `PUT /classes/:id`: Update a class.
*   `DELETE /classes/:id`: Delete a class.

### Attendance
*   `POST /attendance/mark`: Mark attendance for a single student.
*   `POST /attendance/mark/bulk`: Mark attendance for multiple students.
*   `GET /attendance`: Get attendance records (optional class_id, date, student_code filters).
*   `PUT /attendance/:id`: Update an attendance record.
*   `DELETE /attendance/:id`: Delete an attendance record.

### Gamification
*   `GET /gamification/teacher-leaderboard`: Get teacher leaderboard.
*   `GET /gamification/class/:id/charts`: Get class attendance charts.

### Reports
*   `GET /reports/class/:id`: Get class report.
*   `GET /reports/student/:id`: Get student report.
*   `GET /reports/dashboard-summary`: Get dashboard summary.
*   `GET /reports/export/csv`: Export attendance data to CSV.
*   `POST /reports/import/csv`: Import attendance data from CSV.

### Audit Logs
*   `GET /audit`: Get audit logs (optional school_id, limit, action filters).

### Sync
*   `POST /sync/push`: Trigger manual sync from local to cloud.
*   `POST /sync/push/item`: Sync a single item to the cloud.
*   `POST /sync/pull`: Trigger manual sync from cloud to local.
*   `GET /sync/status`: Get sync status.

### Health Check
*   `GET /health`: Get application health status, including Supabase connection.

**Note on Outdated Endpoints**: The `Postman.md` file indicated some endpoints might be outdated. During this review, I've focused on the active routes and controllers. Further investigation would be needed to specifically identify and deprecate any truly outdated endpoints not reflected in the current codebase.

## Phase 5: Testing Strategy

The application utilizes `Jest` for testing, configured as follows:

*   **Test Environment**: `node`.
*   **Test Files**: Matches files ending with `.spec.js`, `.test.js`, `.spec.ts`, or `.test.ts` within the project.
*   **Setup**: Uses `./tests/setup.js` for test environment initialization.
*   **Coverage**: Collects coverage from `controllers`, `models`, `services`, `middleware`, and `routes` directories.

This setup indicates a comprehensive testing approach covering various layers of the application, including unit and integration tests.
