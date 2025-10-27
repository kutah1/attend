# Codebase Analysis Report

This report details a file-by-file analysis of the `frontend` codebase, focusing on understanding its architecture, data flow, and identifying logical issues or inconsistencies with the provided schemas and workflows in `GEMINI.md`.

---

## 1. Root Directory Files

### `.env`
*   **Purpose**: Stores environment variables, specifically `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, which are crucial for connecting the frontend application to the Supabase backend.
*   **Dependencies**: Used by `src/utils/supabaseClient.js`.
*   **Observations**: Standard practice for managing sensitive or environment-specific configuration.

### `package.json`
*   **Purpose**: Defines project metadata, scripts, and lists all project dependencies (runtime and development).
*   **Key Dependencies**:
    *   `react`, `react-dom`, `react-router-dom`: Core React application.
    *   `dexie`, `dexie-react-hooks`: For local IndexedDB management.
    *   `@supabase/supabase-js`: For interacting with Supabase.
    *   `zustand`, `jotai`: State management libraries.
    *   `csv-parse`, `papaparse`, `react-csv`, `react-csv-downloader`: CSV handling.
    *   `@mui/material`, `@radix-ui/*`, `tailwindcss`: UI component libraries and styling.
    *   `uuid`: For generating unique IDs.
    *   `date-fns`: Date utility library.
*   **Observations**: A modern React frontend stack with a clear emphasis on local-first data (Dexie) and cloud synchronization (Supabase), along with robust UI and CSV handling capabilities.

### `eslint.config.js`
*   **Purpose**: Configures ESLint, a static code analysis tool, to enforce coding standards and identify potential issues in JavaScript and JSX files.
*   **Key Configurations**:
    *   Uses recommended configurations from `@eslint/js`, `eslint-plugin-react-hooks`, and `eslint-plugin-react-refresh`.
    *   Targets `.js` and `.jsx` files.
    *   Sets `ecmaVersion` to 2020 and `sourceType` to `module`.
    *   Defines browser globals.
    *   Includes a custom rule to ignore unused variables starting with an uppercase letter or underscore (`'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }]`).
*   **Dependencies**: Relies on ESLint and its plugins listed in `package.json` dev dependencies.
*   **Observations**: Standard setup for a React project to maintain code quality. No immediate logical issues related to the application's core functionality or data flow.

### `index.html`
*   **Purpose**: This is the main HTML entry point for the web application.
*   **Key Functionalities**:
    *   Sets up the basic HTML structure, including metadata and a `<div id="root">` where the React application will be mounted.
    *   Loads the main JavaScript bundle (`/src/main.jsx`) as a module.
*   **Dependencies**: Depends on `src/main.jsx`.
*   **Observations**: Standard React application entry point. No logical issues.

---

## 2. `src/` Directory Files

### `src/main.jsx`
*   **Purpose**: This is the main entry point for the React application. It initializes the React root and renders the main `App` component.
*   **Key Functionalities**:
    *   Imports `React` and `createRoot` from `react-dom/client`.
    *   Imports global CSS (`./index.css`).
    *   Imports the root `App` component (`./App.jsx`).
    *   Finds the `div` with `id="root"` in `index.html`.
    *   Renders the `App` component within `React.StrictMode` for development-time checks.
*   **Dependencies**: Depends on `index.html` (for the `#root` element), `index.css`, and `App.jsx`.
*   **Observations**: Standard React application bootstrapping. No logical issues here.

### `src/App.jsx`
*   **Purpose**: This is the main application component, responsible for routing, initial application setup (database state check and cleanup), and rendering the appropriate UI based on authentication status and user role.
*   **Key Functionalities**:
    *   **Initialization (`useEffect`)**:
        *   Calls `checkDatabaseState()` from `src/utils/dbChecker.js` to determine if the local database is 'empty' or not. This state (`dbState`) influences initial routing.
        *   Calls `cleanExpiredRecords()` from `src/utils/dbChecker.js` for maintenance.
        *   Manages a loading state (`isLoading`) during initialization.
    *   **Routing (`react-router-dom`)**:
        *   Uses `BrowserRouter` to manage client-side routing.
        *   **Public Routes**: `/`, `/onboarding`, `/login`, `/signup`. These are wrapped in `PublicRoute` (from `ProtectedRoute.jsx`).
        *   **Protected Routes**: `/headteacher/*` and `/teacher/*`. These are wrapped in `ProtectedRoute` (from `ProtectedRoute.jsx`) and require specific `allowedRoles`.
        *   Redirects to `/onboarding` if `dbState` is 'empty', otherwise to `/login`.
        *   Includes a catch-all route `*` that redirects to `/login`.
    *   **Global Components**: Renders `Toaster` (for notifications) and `NetworkStatus` (to display online/offline status).
*   **Dependencies**:
    *   `react`, `react-router-dom`, `sonner`.
    *   `./components/Authentication/Login.jsx`
    *   `./components/Authentication/Signup.jsx`
    *   `./components/Authentication/Onboarding.jsx`
    *   `./components/users/headteacher/Headteacher.jsx`
    *   `./components/users/teacher/Teacher.jsx`
    *   `./components/shared/NetworkStatus.jsx`
    *   `./components/Authentication/ProtectedRoute.jsx` (exports `ProtectedRoute` and `PublicRoute`)
    *   `./utils/dbChecker.js`
*   **Observations**:
    *   The initial database state check (`dbState`) is crucial for the onboarding flow.
    *   Role-based access control is implemented via `ProtectedRoute`.
    *   The loading spinner is a good UX practice.
    *   No immediate logical issues within this file itself, but its functionality heavily depends on `dbChecker.js` and `ProtectedRoute.jsx`.

### `src/index.css`
*   **Purpose**: This file imports Tailwind CSS and defines global styles, custom CSS variables, utility classes, and animations for the application.
*   **Key Functionalities**:
    *   Imports `tailwindcss`.
    *   Defines CSS variables for primary, success, danger, and warning colors.
    *   Sets global `box-sizing`, `font-family`, `line-height`, `color`, and `background-color` for the `body`.
    *   Includes custom scrollbar styling.
    *   Defines `focus-visible` styles for accessibility.
    *   Provides specific styling for attendance status indicators (`attendance-present`, `attendance-absent`, `attendance-excused`).
    *   Defines CSS keyframe animations (`fadeIn`, `slideIn`, `bounceIn`) and corresponding utility classes.
    *   Includes utility classes for gradients and shadows.
    *   Contains print-specific styles to hide elements with `.no-print` and adjust background/text colors for printing.
*   **Dependencies**: Relies on Tailwind CSS.
*   **Observations**: This file is purely for styling and visual presentation. It does not contain any application logic or data handling. The custom attendance status classes suggest specific UI elements for displaying attendance.

### `src/App.css`
*   **Purpose**: This file defines additional global styles and utility classes specific to the application, including a CSS reset, base typography, and styles for specific components like page placeholders and unauthorized pages. It also includes dark mode styles.
*   **Key Functionalities**:
    *   CSS reset and base styles for common HTML elements.
    *   Defines styles for `.app` container, `.page-placeholder`, and `.unauthorized-page`.
    *   Includes `sr-only` utility class for accessibility.
    *   Defines focus styles.
    *   Provides dark theme support using `[data-theme="dark"]` attribute selectors.
    *   Includes scrollbar styles and media queries for reduced motion.
*   **Dependencies**: None explicitly imported, but complements `index.css` and Tailwind CSS.
*   **Observations**: This file is purely for styling and visual presentation. It does not contain any application logic or data handling.

### `src/db.js`
*   **Purpose**: Defines the local IndexedDB schema using Dexie.js for the entire application. It sets up the database, tables, indexes, and sync-related hooks. This is a foundational file for the application's data persistence layer.
*   **Key Functionalities**:
    *   **Database Instance**: `export const db = new Dexie('AttendanceAppDB');` creates the Dexie database.
    *   **Sync Tracking Hooks (`addSyncHooks`)**: This function is crucial. It intercepts `creating` and `updating` operations for specific tables (`SYNCED_TABLES`).
        *   On `creating`, it adds `needs_sync = 1`, `local_updated_at = new Date().toISOString()`, and `server_updated_at = null`. This marks new records for synchronization.
        *   On `updating`, it sets `needs_sync = 1` (if not already set) and updates `local_updated_at`. This marks modified records for synchronization.
        *   This mechanism is fundamental to the local-first and eventual consistency model.
    *   **Schema Definition (`db.version(1).stores`)**: Defines all tables with their primary keys and indexes.
        *   `id` is typically the primary key unless another key is specified (e.g., `&slug`).
        *   `&` denotes a unique index.
        *   `*` denotes a multi-entry index.
        *   `&[key1+key2]` denotes a compound unique index.
    *   **`SYNCED_TABLES`**: An array listing which tables will have the `addSyncHooks` applied.
    *   **`db.on('ready')`**: Initializes `sync_meta` with entries for each `SYNCED_TABLES` to track `last_sync_at`.
*   **Key Tables and their Schema Variations (compared to `GEMINI.md` local schema):**
    *   **`schools`**: `db.js` includes `needs_sync`.
    *   **`classes`**: `db.js` includes `needs_sync`.
    *   **`teachers_local` (PII)**: `db.js` includes `reset_token`, `reset_token_expires`, and `needs_sync`. The `reset_token` and `reset_token_expires` fields are *not* in the provided local schema.
    *   **`students_local` (PII)**: `db.js` includes `needs_sync`.
    *   **`attendance`**: `db.js` includes `needs_sync`.
    *   **`attendance_queue_local`**: `db.js` includes `retry_after`. This field is *not* in the provided local schema.
    *   **`documents_local`**: `db.js` includes `mime_type`, `size`, `hash`, and `needs_sync`. The `mime_type`, `size`, `hash` fields are *not* in the provided local schema.
    *   **`document_links_local`**: `db.js` includes `needs_sync`.
    *   **`import_staging_local`**: `db.js` matches `GEMINI.md` exactly. **Observation**: No direct schema discrepancy, but previous analysis identified that `syncService.js` expects `created_by_role` which is not here.
    *   **Additional Tables in `db.js` not in `GEMINI.md` local schema**: `audit_logs_local`, `sync_queue`, `sync_meta`.
*   **Dependencies**: Crucial for any component interacting with local data (`useDexie.js` hook, `syncService.js`, `dbChecker.js`).
*   **Observations**: This file is generally well-structured for a Dexie database. The inclusion of `needs_sync` across many tables and the `sync_meta` table indicates a robust synchronization strategy is intended. However, the presence of fields like `reset_token`, `retry_after`, `mime_type`, `size`, and `hash` that are not in the provided local schema, along with the extra `audit_logs_local` and `sync_queue` tables, indicates either intended extended local functionality or schema inconsistencies that need to be carefully handled by the sync logic.

---

## 3. `src/utils/` Directory Files

### `src/utils/dbChecker.js`
*   **Purpose**: Provides utility functions to check the state of the local Dexie database and perform cleanup of expired records. This is crucial for the application's initial setup and ongoing maintenance.
*   **Key Functionalities**:
    *   **`checkDatabaseState()`**: Determines the application's initial state by checking various conditions in the local database (`schoolCount`, `adminCount`, `teacherCount`, `classCount`, `pendingSyncs`). This function directly influences the routing logic in `App.jsx`.
    *   **`cleanExpiredRecords()`**: Deletes `attendance` records older than 2 months based on `local_updated_at`. Deletes `attendance_queue_local` records older than 2 months based on `created_at`, but only if they are `is_synced`.
*   **Dependencies**: Depends on `db` (from `../db.js`).
*   **Observations**:
    *   The `checkDatabaseState` function provides a robust mechanism for guiding the user through initial setup and flagging potential sync problems.
    *   The `cleanExpiredRecords` function helps manage local database size.
    *   **Logical Issue**: In `cleanExpiredRecords`, the deletion of `attendance` records based on `local_updated_at` does *not* check `needs_sync`. If a record is old but `needs_sync` is still `1`, it might be deleted locally before it's successfully synced to the cloud, leading to data loss.
    *   **Logical Issue**: The `cleanExpiredRecords` for `attendance_queue_local` only deletes records that are `is_synced`. This is correct. However, it relies on `created_at`, which might not be the best field if `updated_at` is more relevant for tracking the last activity on the queue item.

### `src/utils/errorHandler.js`
*   **Purpose**: Provides a centralized error handling mechanism for the application, categorizing errors, displaying user-friendly messages, and performing specific actions (like redirecting on authentication errors).
*   **Key Functionalities**:
    *   **`ERROR_TYPES`**: Defines standardized error categories.
    *   **`ERROR_MESSAGES`**: Maps `ERROR_TYPES` to user-facing messages.
    *   **`ErrorHandler.handle(error, type)`**: Logs errors, displays `sonner` toasts, and redirects to `/login` on `AUTH` errors after clearing local/session storage.
    *   **Static Helper Methods**: Provides convenience methods for specific error types.
*   **Dependencies**: Depends on `sonner` for toast notifications.
*   **Observations**: This is a well-designed and essential utility for a robust application. No immediate logical issues within this file.

### `src/utils/exportUtils.js`
*   **Purpose**: Provides utility functions for converting data to CSV format and initiating downloads, as well as generating attendance reports.
*   **Key Functionalities**:
    *   **`arrayToCSV(data, headers)`**: Converts an array of data objects to a CSV string, handling commas.
    *   **`exportToCsv(data, filename, headers)`**: Creates a `Blob` and triggers a browser download.
    *   **`generateAttendanceReport(classId, attendance, students, teacher)`**: Filters students, calculates attendance counts and percentages, and returns report data.
*   **Dependencies**: None explicitly imported, but relies on browser DOM APIs for file download.
*   **Observations**:
    *   The CSV export functionality is standard and robust.
    *   **Logical Issue**: In `generateAttendanceReport`, the `attendance` array is filtered by `record.studentId === student.id`. However, the `attendance` table in `db.js` and `GEMINI.md` uses `student_code`, not `studentId`. Similarly, `students` table uses `id` and `student_code`. The report generation logic should use `student_code` for consistency. Also, `student.class` is used, but the `students_local` schema has `class_id`. This indicates a potential mismatch in how student and attendance data are structured or accessed.
    *   **Logical Issue**: `totalClasses: attendance.length` in `generateAttendanceReport` assumes that the `attendance` array passed in contains *all* relevant attendance records for the period being reported. This can lead to inaccurate `totalClasses`.
    *   **Logical Issue**: `teacher: teacher.name` assumes the `teacher` object has a `name` property. The `teachers_local` schema has `first_name` and `last_name`.

### `src/utils/supabaseClient.js`
*   **Purpose**: Initializes and exports the Supabase client instance, which is used throughout the application to interact with the Supabase backend.
*   **Key Functionalities**:
    *   Retrieves Supabase URL and Anon Key from environment variables.
    *   Performs basic validation.
    *   Creates and exports the `supabase` client instance.
*   **Dependencies**: Depends on environment variables.
*   **Observations**: Standard and correct setup for Supabase client. No logical issues.

---

## 4. `src/hooks/` Directory Files

### `src/hooks/useDexie.js`
*   **Purpose**: Provides custom React hooks for interacting with the local Dexie database, leveraging `dexie-react-hooks`'s `useLiveQuery` for reactive data.
*   **Key Functionalities**:
    *   `useStudents(schoolId)`: Fetches students and maps `class_id` to `className`.
    *   `useTeachers(schoolId)`: Fetches teachers.
    *   `useClasses(schoolId)`: Fetches classes.
    *   `useAttendance(schoolId, date)`: Fetches attendance records for a specific date.
    *   `useStagedImports(schoolId)`: Fetches staged import records.
    *   `useDocuments(schoolId)`: Fetches documents.
    *   `useOfflineChanges(tableName)`: Fetches pending sync items from `db.sync_queue`.
    *   `useSyncStatus(tableName)`: Fetches sync metadata from `db.sync_meta`.
    *   `useOfflineStatus()`: Tracks browser online/offline status.
*   **Dependencies**: `react`, `dexie-react-hooks`, `db`.
*   **Observations**:
    *   Well-designed for reactive access to local data.
    *   **Logical Issue**: In `useStudents`, the mapping of `class_id` to `className` is done by fetching *all* classes for the `schoolId`. This is efficient if there are not too many classes.

---

## 5. `src/stores/` Directory Files

### `src/stores/attendanceStore.js`
*   **Purpose**: Manages the state and actions related to attendance records, interacting with Dexie and triggering synchronization.
*   **Key Functionalities**:
    *   **State**: `classAttendance`, `selectedDate`, `isLoading`, `error`.
    *   **Actions**: `loadClassAttendance`, `markBulkAttendance`, `updateAttendance`, `getClassStats`.
    *   `markBulkAttendance` and `updateAttendance` save to `db.attendance`, add to `db.attendance_queue_local`, and trigger `syncService.sync()`.
*   **Dependencies**: `zustand`, `uuid`, `db`, `syncService`, `ErrorHandler`, `useAuthStore`.
*   **Observations**:
    *   Effectively encapsulates attendance logic and state.
    *   Correctly uses `uuidv4()` and interacts with `db.attendance` and `db.attendance_queue_local`.
    *   **Logical Issue**: `syncService.sync()` is triggered after every `markBulkAttendance` and `updateAttendance`. This could lead to frequent sync calls.

### `src/stores/authStore.js`
*   **Purpose**: Manages authentication state, including login, logout, password reset, and user profile updates, integrating with Supabase Auth and local Dexie.
*   **Key Functionalities**:
    *   **State**: `user`, `isAuthenticated`, `role`, `schoolId`, `token`, `isLoading`, `error`.
    *   **Actions**: `login`, `logout`, `updateUser`, `resetPassword`.
    *   `login` attempts local login first, then Supabase. On Supabase success, fetches `teacherData` from `teachers_cloud` and stores it in `db.teachers_local`.
    *   **Persistence**: Uses `zustand/middleware/persist` to persist `user`, `isAuthenticated`, `role`, `schoolId` (excluding `token`).
*   **Dependencies**: `zustand`, `zustand/middleware/persist`, `supabase`, `ErrorHandler`, `db`.
*   **Observations**:
    *   Well-designed for online/offline authentication.
    *   **Logical Issue**: In `login`, when a user logs in via Supabase, the `teacherData` is fetched from `teachers_cloud`. The `teachers_cloud` schema in `GEMINI.md` *does not* contain `first_name` and `last_name`. However, the code attempts to store `teacherData.first_name` and `teacherData.last_name` into `db.teachers_local`. This will result in `undefined` values being stored for `first_name` and `last_name` in `db.teachers_local` if these fields are not returned by the `teachers_cloud` query. This is a critical data integrity issue for PII.

### `src/stores/themeStore.js`
*   **Purpose**: Manages the application's theme (dark/light mode).
*   **Key Functionalities**:
    *   **State**: `darkMode`.
    *   **Actions**: `toggleDarkMode()`.
    *   **Persistence**: Persists `darkMode` state to local storage.
*   **Dependencies**: `zustand`, `zustand/middleware/persist`.
*   **Observations**: Purely presentational. No logical issues.

---

## 6. `src/services/` Directory Files

### `src/services/syncService.js`
*   **Purpose**: The central synchronization service managing data flow between local Dexie and remote Supabase.
*   **Key Functionalities**:
    *   Handles online/offline status, triggers `syncAll()` when online.
    *   `syncStatus` observable for real-time updates.
    *   `syncAll()` orchestrates `processQueue()`, `syncStudents()`, `syncTeachers()`, `syncAttendance()`, `syncClasses()`, `syncStagedImports()`, and `cleanupExpiredRecords()`.
    *   `processQueue()`: Processes items from `db.sync_queue` (insert, update, delete to Supabase) with retries.
    *   `syncStudents()`: Fetches `needs_sync` students, resolves conflicts, upserts to `students_cloud`.
    *   `syncTeachers()`: Fetches `needs_sync` teachers, resolves conflicts, upserts to `teachers_cloud`.
    *   `cleanupExpiredRecords()`: Deletes `is_deleted: 1` records older than 30 days.
    *   `syncAttendanceQueue()`: Processes `db.attendance_queue_local` records, inserts payload to Supabase `attendance_queue`.
    *   `syncStagedImports()`: Fetches `pending_sync` imports, invokes Supabase Edge Functions (`process-headteacher-staged-import` or `process-teacher-staged-import`), updates local status.
    *   `syncApprovedStudents()`: Fetches `enrolled` students from `students_cloud`, attempts to retrieve PII from `db.import_staging_local`, merges, and puts into `db.students_local`.
    *   `syncDocuments()`: Fetches all `documents` from Supabase, updates `db.documents_local`.
    *   `syncClasses()`: Fetches all `classes` from Supabase, updates `db.classes`.
    *   `startPeriodicSync()`/`stopPeriodicSync()` for background sync.
*   **Dependencies**: `db`, `supabase`, `ErrorHandler`, `sonner`, `rxjs`.
*   **Observations**:
    *   **Missing `syncAttendance()` Implementation**: Called in `syncAll()`, but not defined. Critical functional bug.
    *   **`syncTeachers()` - Discrepancy with Cloud Schema**: Sends `reset_token` and `reset_token_expires` (from `db.teachers_local`) to `teachers_cloud`, which lacks these fields.
    *   **`syncStagedImports()` - Reliance on Non-Existent Field**: Uses `imp.created_by_role`, but `db.import_staging_local` does *not* have this field. Breaks import approval workflow.
    *   **`syncApprovedStudents()` - PII Handling Flaw**: Flawed logic for merging `cloudStudent` (non-PII) with `localPII`. Risks data loss or incorrect PII association.
    *   **`syncDocuments()` and `syncClasses()` - Inefficient Full Sync**: Fetch *all* records instead of incremental syncs, despite `db.sync_meta` being available.
    *   **`cleanupExpiredRecords()` - Potential Data Loss**: Deletes `attendance` records without checking `needs_sync`.
    *   **`processQueue()` - Redundancy/Conflict**: Potential for redundant sync attempts with specific sync methods.

---

## 7. `src/components/Authentication/` Directory Files

### `src/components/Authentication/Login.jsx`
*   **Purpose**: UI and logic for user login.
*   **Key Functionalities**: Handles form input, calls `login` from `useAuthStore`, navigates based on user role, displays toasts.
*   **Dependencies**: `react`, `react-router-dom`, `sonner`, `react-icons/fc`, `../../stores/authStore`.
*   **Observations**:
    *   Correctly separates UI from auth logic.
    *   "Remember Me" checkbox and "Sign Up with Google" button are present but their functionality is not explicitly handled here.
    *   **Logical Issue**: The `login` action in `useAuthStore` attempts to store `first_name` and `last_name` into `db.teachers_local` from `teachers_cloud`, which lacks these fields. This impacts data integrity.

### `src/components/Authentication/Signup.jsx`
*   **Purpose**: UI and logic for new teacher signup.
*   **Key Functionalities**: Handles form input, client-side validation, `supabase.auth.signUp()`, stores teacher PII in `db.teachers_local`, navigates to `/login`.
*   **Dependencies**: `react`, `react-router-dom`, `sonner`, `../../utils/supabaseClient`, `../../db`.
*   **Observations**:
    *   Handles client-side validation and Supabase Auth signup.
    *   Stores PII in `db.teachers_local`.
    *   **Logical Issue (UI/Form Field Mismatch)**: `formData` includes `schoolId` and `teacherCode`, but no corresponding input fields in JSX. `teacher_code` defaults to `authData.user.id`. Input for `department` has `name="tagline"` but `formData` uses `department`. `timezone` input with "Email" placeholder is incorrect.
    *   **Logical Issue (PII in `teachers_cloud`)**: `syncTeachers` will send PII to `teachers_cloud`, which is PII-segregated.

### `src/components/Authentication/Onboarding.jsx`
*   **Purpose**: Guides new headteachers through initial school and admin account setup.
*   **Key Functionalities**:
    *   Multi-step form, `supabase.auth.signUp()` (sets `role: 'headteacher'`), calls Supabase Edge Function `'create-school-and-teacher'`, stores school and headteacher data in local Dexie.
*   **Dependencies**: `react`, `react-router-dom`, `sonner`, `../../utils/supabaseClient`, `../../db`.
*   **Observations**:
    *   Critical for initial setup. Uses Edge Function for complex logic.
    *   **Logical Issue (PII in Supabase Auth `options.data`)**: `supabase.auth.signUp` includes `first_name` and `last_name` in `options.data`. Clarification needed on PII segregation.
    *   **Logical Issue (Secret Key Handling)**: Stores `secret_key` in `db.schools`. Secure handling is paramount.
    *   **Missing Validation**: Lacks client-side validation for `firstName`, `lastName`, `email`, `password`, `confirmPassword` before `handleSubmit`.

### `src/components/Authentication/ProtectedRoute.jsx`
*   **Purpose**: Controls access to routes based on user authentication status and role.
*   **Key Functionalities**:
    *   `ProtectedRoute`: Redirects unauthenticated users to `/login`. Redirects unauthorized users (wrong `allowedRoles`) to their dashboard.
    *   `PublicRoute`: Redirects authenticated users from public routes to their dashboard.
*   **Dependencies**: `react`, `react-router-dom`, `../../stores/authStore`.
*   **Observations**: Correctly handles authentication and role-based authorization. No logical issues.

---

## 8. `src/components/services/` Directory Files

### `src/components/services/queueService.js`
*   **Purpose**: Provides utility functions for interacting with `attendance_queue_local`.
*   **Key Functionalities**: `addToQueue`, `getPendingQueue`, `markSynced`.
*   **Dependencies**: `db`.
*   **Observations**:
    *   Provides a clear API for the local attendance queue.
    *   **Logical Issue**: `markSynced` increments `sync_attempt_count` *after* setting `is_synced` to `1`. If called externally, it could interfere with `syncService.js`'s retry logic.
    *   **Logical Issue**: The `retry_after` field in `db.attendance_queue_local` is unused by this service.

### `src/components/services/syncService.js`
*   **Purpose**: Contains specific synchronization functions related to staged imports and approved students.
*   **Key Functionalities**:
    *   `syncStagedImportsToCloud()`: Fetches `pending_sync` imports, invokes Supabase Edge Function `'stage-student-import'`, updates local status.
    *   `syncApprovedStudentsFromCloud()`: Fetches `enrolled` students from `students_cloud`, retrieves PII from `db.import_staging_local`, merges, and puts into `db.students_local`.
*   **Dependencies**: `db`, `supabase`.
*   **Observations**:
    *   **Logical Issue (Redundancy/Conflict)**: This file is a redundant or outdated version of parts of the main `src/services/syncService.js`. Its presence creates confusion and potential for conflicting synchronization logic.
    *   **Logical Issue (`syncStagedImportsToCloud()` vs. `syncStagedImports()` in main `syncService.js`)**: Invokes different Edge Functions (`'stage-student-import'` vs. `'process-headteacher-staged-import'`/`'process-teacher-staged-import'`).
    *   **Logical Issue (`syncApprovedStudentsFromCloud()` PII Handling)**: Identical flawed PII handling logic as in the main `syncService.js`.

---

## 9. `src/components/shared/` Directory Files

### `src/components/shared/CSVExporter.jsx`
*   **Purpose**: Reusable button for exporting various data types to CSV.
*   **Key Functionalities**: Fetches data from local Dexie, formats it, triggers browser download. Handles attendance, students, teachers, classes.
*   **Dependencies**: `react`, `sonner`, `papaparse`, `date-fns`, `db`, `ErrorHandler`.
*   **Observations**:
    *   Well-designed, flexible, and reusable. Correctly fetches local PII for reports.
    *   **Logical Issue**: In `fetchClassData`, calculating `studentCounts` involves separate `db.students_local.count()` queries for each class, which could be a performance bottleneck for many classes.

### `src/components/shared/CSVImporter.jsx`
*   **Purpose**: Generic modal dialog for importing data from a CSV file.
*   **Key Functionalities**: Handles file selection, `papaparse` parsing, previews data, passes parsed data to `onImport` callback.
*   **Dependencies**: `react`, `@mui/material`, `papaparse`.
*   **Observations**: Well-designed, reusable UI component. Correctly separates parsing from type-specific validation. No logical issues within this file.

### `src/components/shared/NetworkStatus.jsx`
*   **Purpose**: Provides visual feedback to the user about network connectivity.
*   **Key Functionalities**: Tracks `isOnline` status using `window` events, displays message when offline.
*   **Dependencies**: `react`, `lucide-react`.
*   **Observations**: Simple, effective, user-friendly. Purely UI. No logical issues.

### `src/components/shared/ProfileModal.jsx`
*   **Purpose**: Displays a modal dialog showing a user's profile information.
*   **Key Functionalities**: Displays user's name, role, contact, and school info. Conditionally renders teacher-specific fields.
*   **Dependencies**: `react`, `@mui/material` components and icons.
*   **Observations**:
    *   Purely presentational.
    *   **Logical Issue (Data Source for `user.profile`)**: Expects fields like `phone`, `address`, `title`, `joinDate`, `class`, `subject` under `user.profile`. These are not present in `teachers_cloud` schema in `GEMINI.md` or explicitly populated in `authStore.js`. This is a discrepancy between UI expectation and available data.

---

## 10. `src/components/users/headteacher/` Directory Files

### `src/components/users/headteacher/Headteacher.jsx`
*   **Purpose**: Main dashboard for 'headteacher' role. Manages students, teachers, attendance reports, and staged imports.
*   **Key Functionalities**:
    *   Tabbed interface for different sections.
    *   Student/Teacher Management: Displays searchable lists, allows edit/delete (marks `is_deleted: 1`, `needs_sync: 1`).
    *   Attendance Reports: `generateReportForClass` calculates attendance stats. Opens modal for report viewing and export.
    *   Staging: Renders `PendingApprovalsTab`.
    *   CSV Import/Export: Uses `CSVImporter` and `exportToCsv`. `handleImportData` differentiates headteacher direct imports from teacher-staged imports.
    *   Profile & Logout.
*   **Dependencies**: `react`, `react-router-dom`, `sonner`, `react-hook-form`, `@mui/material`, `react-resizable-panels`, `db`, `exportUtils`, `useAuthStore`, `useDexie`, `PendingApprovalsTab`, `CSVImporter`.
*   **Observations**:
    *   Comprehensive component.
    *   **Logical Issue (Attendance Report `totalDays`)**: `totalDays` is calculated as `uniqueDates.length`. This can be inaccurate if there are days without attendance records within the date range.
    *   **Logical Issue (Student Class Assignment in Report)**: `classTeacher` lookup (`teachers.find((t) => t.class_id === cls.id)`) assumes `teacher.class_id`, which is *not* in the `teachers_local` schema. This will always result in "Not Assigned".
    *   **Logical Issue (Import `created_by_role`)**: `handleImportData` correctly sets `created_by_role: user.role` in `db.import_staging_local` for teacher imports, resolving a previous inconsistency.

### `src/components/users/headteacher/PendingApprovalsTab.jsx`
*   **Purpose**: Displays pending student import requests for headteacher approval/rejection.
*   **Key Functionalities**:
    *   Fetches `import_staging_local` records using `useStagedImports`.
    *   Filters to show `draft` or `pending_sync` imports *not* created by a headteacher.
    *   `handleApprove`: Updates `status` to `'pending_sync'` in `db.import_staging_local`.
    *   `handleReject`: Updates `status` to `'rejected'` in `db.import_staging_local`.
*   **Dependencies**: `react`, `sonner`, `@mui/material`, `db`, `useAuthStore`, `useDexie`.
*   **Observations**:
    *   Correctly implements headteacher's role in import workflow.
    *   **Logical Issue**: The filtering logic `item.created_by_role !== 'headteacher'` relies on `created_by_role` in `db.import_staging_local`. As identified in `db.js` analysis, this field is *not* present in the `db.import_staging_local` schema. This means `item.created_by_role` will be `undefined`, and the filter will effectively show *all* `draft` or `pending_sync` imports, regardless of who created them.
    *   **Logical Issue**: The `handleReject` function sets the status to `'rejected'`. The `GEMINI.md` workflow for teacher imports doesn't explicitly mention a `'rejected'` status.

---

## 11. `src/components/users/teacher/` Directory Files

### `src/components/users/teacher/Teacher.jsx`
*   **Purpose**: Main dashboard for 'teacher' role. Marks attendance, adds notes, exports data.
*   **Key Functionalities**:
    *   Retrieves `classId`, `schoolId`, `teacherCode` from `user?.profile`.
    *   Uses Dexie hooks for students and attendance.
    *   `markBulkAttendance()`: Marks all students present/absent, updates `db.attendance` with `needs_sync: 1`.
    *   `handleAttendanceChange()`: Updates single student attendance, `db.attendance` with `needs_sync: 1`.
    *   `handleDescriptionSave()`: Saves notes, updates/adds `db.attendance` with `needs_sync: 1`.
    *   `handleSaveAttendance()`: Intended to save, but currently sets `needs_sync: 0` for records that were `needs_sync: 1`, preventing cloud sync.
    *   `handleExportCSV()`: Manually constructs and downloads CSV.
*   **Dependencies**: `react`, `react-router-dom`, `date-fns`, `sonner`, `@mui/material`, `useAuthStore`, `ProfileModal`, `useThemeStore`, `useDexie`, `db`.
*   **Observations**:
    *   Core attendance marking interface.
    *   **Logical Issue (Data Source for `user.profile.class_id`, `school_id`, `teacher_code`)**: Retrieves `classId`, `schoolId`, `teacherCode` from `user?.profile`. `teachers_local` schema *does not* have `class_id` or `school_id`. This will likely result in `undefined` values, preventing data fetching.
    *   **Logical Issue (`handleSaveAttendance` bug)**: Sets `needs_sync: 0` prematurely, preventing cloud synchronization. Major data sync bug.
    *   **Logical Issue (CSV Export)**: Manually constructs CSV, duplicating logic from `exportUtils.js`.
    *   **UI/UX**: `selectedDate` is hardcoded to today. Search uses `student.name` and `student.rollNumber`, which are not directly available in `students_local`.

### `src/components/users/teacher/TeacherCsvImport.jsx`
*   **Purpose**: Allows teachers to import student data from CSV, staging it for headteacher approval.
*   **Key Functionalities**:
    *   Retrieves `schoolId`, `classId` from `user?.profile`.
    *   Handles file selection, `papaparse` parsing, client-side validation (file type, required columns).
    *   Stages data in `db.import_staging_local` with `status: 'pending_sync'`, `created_by`, and `created_by_role`.
*   **Dependencies**: `react`, `sonner`, `@mui/material`, `db`, `useAuthStore`, `Papa`.
*   **Observations**:
    *   Correctly implements teacher's side of student import workflow.
    *   **Logical Issue**: Retrieves `schoolId` and `classId` from `user?.profile`. `teachers_local` schema *does not* have `class_id` or `school_id`. This will likely result in `undefined` values for `schoolId`, preventing the import.
    *   `created_by_role: user.role` is correctly added to `db.import_staging_local`, providing necessary data for the approval workflow.

---

## 12. Supabase Edge Functions (`src/edge_functions/`)

### `src/edge_functions/create_school_and_teacher.md`
*   **Purpose**: This Markdown file describes the deployment and code for a Supabase Edge Function named `process-staged-import`. This function is intended to process staged import data (students or teachers) and insert it into the respective `_cloud` tables in Supabase.
*   **Key Functionalities (as described in the TypeScript code)**:
    *   **CORS Handling**: Standard CORS headers are set.
    *   **Input**: Expects a JSON body with `importId`, `schoolId`, `dataType` ('student' or 'teacher'), and `rawDataJson` (a JSON string of records).
    *   **Supabase Client**: Initializes a Supabase client using `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The use of `SERVICE_ROLE_KEY` is critical as it bypasses Row Level Security (RLS), allowing the function to perform privileged inserts.
    *   **Student Import (`dataType === 'student'`)**:
        *   Maps `records` (parsed from `rawDataJson`) to `studentsToInsert` objects.
        *   Inserts these into `public.students_cloud`.
        *   Fields inserted: `school_id`, `student_code`, `first_name`, `last_name`, `class_id`, `status` (hardcoded to 'enrolled').
    *   **Teacher Import (`dataType === 'teacher'`)**:
        *   Maps `records` to `teachersToInsert` objects.
        *   Inserts these into `public.teachers_cloud`.
        *   Fields inserted: `school_id`, `teacher_code`, `first_name`, `last_name`, `email`, `role` (defaults to 'teacher'), `approved` (hardcoded to `true`).
*   **Dependencies**: Supabase project, Deno runtime for Edge Functions.
*   **Observations**:
    *   **Naming Discrepancy**: The file is named `create_school_and_teacher.md`, but the content describes a function named `process-staged-import`. This is a significant naming inconsistency that can lead to confusion.
    *   **PII Handling (Critical Issue)**:
        *   For `dataType === 'student'`, the function attempts to insert `first_name` and `last_name` into `public.students_cloud`. However, the `public.students_cloud` schema in `GEMINI.md` *does not* contain `first_name` or `last_name`. This is a direct contradiction of the PII segregation principle. This will either cause an error during insertion or Supabase will silently ignore these fields, leading to incomplete data in the cloud.
        *   For `dataType === 'teacher'`, the function attempts to insert `first_name`, `last_name`, and `email` into `public.teachers_cloud`. Again, the `public.teachers_cloud` schema in `GEMINI.md` *does not* contain `first_name`, `last_name`, or `email`. This is another direct contradiction of the PII segregation principle.
    *   **Workflow Contradiction (Students)**: Hardcodes `status: 'enrolled'` for students, which conflicts with the "Real-World Scenario: Teacher-Initiated Student Import" in `GEMINI.md` stating that for teacher imports, students should be inserted with `status: 'pending_approval'`.
    *   **Workflow Contradiction (Teachers)**: Hardcodes `approved: true` for teachers, contradicting the `public.teachers_cloud` default of `false` and the expected approval workflow.
    *   **Connection to Frontend**: This `process-staged-import` function seems to be the one that `src/components/services/syncService.js` (the redundant one) calls as `'stage-student-import'`. The main `src/services/syncService.js` calls `'process-headteacher-staged-import'` or `'process-teacher-staged-import'`. This further highlights the confusion and potential for conflicting logic.

### `src/edge_functions/generate_csv_export.md`
*   **Purpose**: This Markdown file describes the intended functionality of a Supabase Edge Function named `generate_csv_report`. Its purpose is to asynchronously generate various CSV reports (attendance, student rosters, teacher lists), upload them to Supabase Storage, record metadata in the `documents` table, and track usage.
*   **Key Functionalities (as described)**:
    *   **Asynchronous Processing**: Offloads heavy report generation from the client, preventing UI freezes.
    *   **Server-side Data Access**: Enables efficient and secure querying of large datasets directly from the cloud database.
    *   **Supabase Storage Integration**: Stores generated CSVs directly in Supabase Storage.
    *   **Metadata Management**: Records report metadata (file path, name, type) in `public.documents`.
    *   **Usage Tracking**: Invokes `increment-usage-counter` for `csv_exports`.
    *   **RLS Bypass**: Mentions that it "May require `SUPABASE_SERVICE_ROLE_KEY` to access all necessary data for reports, regardless of the requesting user's RLS permissions."
*   **Interaction Details**:
    *   **Invoked by**: Client-side export requests (e.g., `handleExport` in `Headteacher.jsx`).
    *   **Input**: Receives a JSON payload containing `school_id`, `report_type` (e.g., `'attendance_report'`, `'student_roster'`), `filters` (e.g., `class_id`, `date_range`), and `user_id` (for audit/permissions).
    *   **Output**: Returns a success/error status, and potentially the `document_id` of the newly created document.
    *   **Modifies/Accesses Cloud Tables**: Reads from `public.attendance`, `public.students_cloud`, `public.teachers_cloud`, `public.classes`. Inserts into `public.documents`.
    *   **Invokes**: `increment-usage-counter`.
*   **Current Status**: "Needs Implementation."
*   **Dependencies**: Supabase Storage, `increment-usage-counter` Edge Function.
*   **Observations**:
    *   **Critical Missing Implementation**: This Edge Function is explicitly marked as "Needs Implementation." The frontend (`Headteacher.jsx`) currently performs client-side CSV generation and download using `Papa.unparse` and browser `Blob` APIs. It does *not* invoke this Edge Function. This is a major logical gap and a "disconnected" part of the intended architecture. The frontend's `handleExport` needs to be updated to call this Edge Function.
    *   **PII Handling for Reports**: The function is described as reading from `public.students_cloud` and `public.teachers_cloud`. As per `GEMINI.md`, these tables are PII-segregated and *do not* contain `first_name` or `last_name`. If the generated reports are expected to include PII (like student/teacher names, which `CSVExporter.jsx` currently fetches from local PII tables), this Edge Function would need a mechanism to securely access or reconstruct this PII. This implies a potential gap in the cloud schema for reporting PII or a need for the Edge Function to be designed to handle PII securely.
    *   **Consistency with `documents_local`**: The Edge Function inserts into `public.documents`. The frontend has `db.documents_local` which is intended to sync with `public.documents`. This is consistent.
    *   **Usage Tracking**: The invocation of `increment-usage-counter` indicates a planned billing or analytics feature.

---

## New Feature Request: Role-based Onboarding (User Choice)

**Description:** The current onboarding flow (handled by `src/components/Authentication/Onboarding.jsx`) implicitly defaults to setting up a Headteacher account and a new school. The new requirement is to allow the user to explicitly choose their role (Headteacher or Teacher) on an initial onboarding page.

**Current State & User's Testing:**
*   The Headteacher onboarding flow, as tested by the user, works correctly for creating a school and an associated Headteacher.
*   The login functionality for Headteachers also works.

**Impact on Existing Components & Workflow:**

*   **`src/App.jsx`**: The initial routing logic, currently navigating to `/onboarding` if the database is `empty`, would need to be updated to first present a role selection UI.
*   **New "Role Selection" Page (Conceptual)**: A new UI component is necessary as the very first step of onboarding.
    *   If "Headteacher" is chosen, the flow should proceed to the *existing* `src/components/Authentication/Onboarding.jsx`.
    *   If "Teacher" is chosen, a *new* onboarding flow for teachers must be implemented.
*   **`src/components/Authentication/Onboarding.jsx` (Headteacher Flow)**: This component would remain largely unchanged structurally, serving specifically the Headteacher onboarding path.
*   **New Teacher Onboarding Flow (Conceptual)**:
    *   **UI/UX**: This would require new UI steps. Unlike the Headteacher flow (which involves creating a new school), the Teacher flow would focus on joining an *existing* school. Based on the `GEMINI.md` schemas, a teacher is linked to a `school_id`. Therefore, the teacher onboarding would need to:
        *   Allow the teacher to identify the `school_id` they wish to join. This could be via the `school_slug` (unique in `public.schools`) or `school.name`.
        *   Collect the teacher's PII (`first_name`, `last_name`, `email`, `password`) to create their `auth.users` entry and `teachers_local` record.
        *   The `teachers_cloud` schema includes `teacher_code` (unique), `school_id`, `user_id`, `role`, `approved`. The onboarding flow would need to provide these.
    *   **Backend Support (Supabase Edge Functions)**: The existing `create-school-and_teacher.md` Edge Function is specifically for Headteacher/School setup. A **new or modified Edge Function** would be required to support the new teacher onboarding path. This function would need to:
        *   Verify the existence of the `school_id` (or `school_slug`).
        *   Create an `auth.users` entry for the new teacher.
        *   Create a `public.teachers_cloud` entry, linking it to the `school_id` and the new `auth.users.id`. The `role` would be 'teacher' and `approved` would likely be `false` initially, requiring Headteacher approval as per the existing `teachers_cloud` schema and workflow.
        *   The `teacher_code` would need to be generated or provided.
*   **`src/stores/authStore.js` and `src/services/syncService.js`**: These would need to adapt to handle the data structures and states resulting from the new teacher onboarding flow, ensuring proper local storage and synchronization of teacher data and their association with schools.

**Key Logical Gaps/Considerations for this Feature (Strictly based on `GEMINI.md` schemas):**

*   **Teacher-School Association Mechanism**: How will a new teacher identify and associate with an existing school? The `public.schools` table has `slug` (unique) and `name`. The onboarding UI could allow input of a school slug or name to find the `school_id`.
*   **Teacher `approved` Status**: The `public.teachers_cloud` schema includes an `approved` boolean field, defaulting to `false`. The teacher onboarding flow should likely set this to `false` initially, requiring a Headteacher to approve the new teacher's access, consistent with the existing approval workflow for teachers.
*   **Teacher `teacher_code`**: The `public.teachers_cloud` schema requires a unique `teacher_code`. The onboarding process would need to generate or assign this.
*   **PII Segregation**: The teacher onboarding flow must ensure that PII (`first_name`, `last_name`, `email`) is handled according to the PII segregation principle. `auth.users` will store `email`. `teachers_local` will store `first_name`, `last_name`, `email`. `teachers_cloud` will *not* store `first_name`, `last_name`, `email`. The Edge Function for teacher onboarding must respect this.

---
