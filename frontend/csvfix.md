# Detailed Plan for CSV Import/Export Functionality

This plan outlines the steps to implement robust CSV import/export for students and teachers, ensuring data integrity and seamless synchronization between local DexieDB and cloud Supabase, adhering to both `db.js` and `GEMINI.md` schemas.

---

## Overall Goal:
Implement a secure and reliable CSV import/export feature for student and teacher data, with local staging, validation, and cloud synchronization, providing clear user feedback throughout the process.

---

## Phase 1: Dynamic Data Type Handling & Local Validation (Frontend - `Headteacher.jsx`, `CSVImporter.jsx`)

**Objective:** Ensure the frontend correctly identifies the data type (student/teacher) for import and performs initial validation before staging.

### Action 1.1: Modify `handleImport` in `Headteacher.jsx`

*   **Change:** Update the `handleImport` function to accept a `dataType` string argument (`'student'` or `'teacher'`).
*   **Update `onClick` handlers:** Modify the `onClick` events for the "Import Students" and "Import Teachers" buttons to call `handleImport('student')` and `handleImport('teacher')` respectively.
*   **Code Snippet (Example):**
    ```javascript
    // In Headteacher.jsx
    const handleImport = (dataType) => {
      setImportDialog(true);
      // Store the dataType temporarily if needed, or pass it directly to onImport
      // For now, we'll pass it directly to handleImportData via CSVImporter
    };

    // ... inside render ...
    <Button onClick={() => handleImport('student')}>Import Students</Button>
    <Button onClick={() => handleImport('teacher')}>Import Teachers</Button>
    ```

### Action 1.2: Modify `handleImportData` in `Headteacher.jsx`

*   **Change:** Update `handleImportData` to accept `parsedData` (from `CSVImporter`) and the `dataType` (from `handleImport`).
*   **Implement Local CSV Header Validation:**
    *   Define `expectedStudentHeaders` and `expectedTeacherHeaders` arrays based on the `db.js` local schema fields that are relevant for import.
        *   `expectedStudentHeaders = ['student_code', 'first_name', 'last_name', 'class_id']`
        *   `expectedTeacherHeaders = ['teacher_code', 'first_name', 'last_name', 'email', 'role']`
    *   Extract headers from `parsedData` (`Object.keys(parsedData[0])`).
    *   Compare extracted headers with `expectedHeaders` for the given `dataType`.
    *   If mismatch, display `toast.error` message (e.g., "Invalid CSV format for students. Expected headers: ...") and `return` to prevent staging.
*   **Update Staging Payload:** Use the received `dataType` when adding to `db.import_staging_local`.
*   **Code Snippet (Example):**
    ```javascript
    // In Headteacher.jsx
    const handleImportData = async (parsedData, dataType) => {
      try {
        // 1. Local Header Validation
        const csvHeaders = Object.keys(parsedData[0] || {});
        let expectedHeaders = [];
        if (dataType === 'student') {
          expectedHeaders = ['student_code', 'first_name', 'last_name', 'class_id'];
        } else if (dataType === 'teacher') {
          expectedHeaders = ['teacher_code', 'first_name', 'last_name', 'email', 'role'];
        }

        const missingHeaders = expectedHeaders.filter(header => !csvHeaders.includes(header));
        if (missingHeaders.length > 0) {
          toast.error(`Missing required headers for ${dataType} import: ${missingHeaders.join(', ')}`);
          return;
        }

        // 2. Stage Data
        const importId = `import_${Date.now()}`;
        await db.import_staging_local.add({
          id: importId,
          school_id: schoolId,
          upload_timestamp: new Date().toISOString(),
          data_type: dataType, // Now dynamic
          raw_data_json: JSON.stringify(parsedData),
          status: 'draft',
          created_by: user.id,
        });
        toast.success(`CSV data for ${dataType} staged for import. Please review and sync.`);
      } catch (error) {
        console.error('Error staging CSV data to Dexie:', error);
        toast.error('Failed to stage CSV data.');
      }
    };
    ```

### Action 1.3: Update `CSVImporter` `onImport` call

*   **Change:** Ensure `CSVImporter` passes both `parsedData` and the `dataType` to the `onImport` prop. This will require modifying the `CSVImporter` component to accept `dataType` as a prop.
*   **Code Snippet (Example):**
    ```javascript
    // In Headteacher.jsx (where CSVImporter is rendered)
    <CSVImporter
      open={importDialog}
      onClose={() => setImportDialog(false)}
      onImport={(data) => handleImportData(data, /* need to pass dataType here */)} // This needs refinement
    />

    // This implies we need to store the dataType in state when handleImport is called
    // New state: const [currentImportType, setCurrentImportType] = useState(null);
    // handleImport = (type) => { setImportDialog(true); setCurrentImportType(type); }
    // onImport={(data) => handleImportData(data, currentImportType)}
    ```

---

## Phase 2: CSV Import/Export Data Mapping (Frontend - `Headteacher.jsx`)

**Objective:** Ensure data is correctly mapped between user-friendly CSV headers and internal schema names during import and export.

### Action 2.1: Refine `handleImportData` (Mapping)

*   **Change:** Before staging, map CSV headers to internal schema names if they differ (e.g., CSV `Student ID` to `student_code`). This ensures consistency. This might involve a simple loop or a mapping object.
*   **Code Snippet (Example):**
    ```javascript
    // Inside handleImportData, after validation, before staging
    const mappedData = parsedData.map(row => {
      const newRow = {};
      if (dataType === 'student') {
        newRow.student_code = row['student_code'] || row['Student ID']; // Example mapping
        newRow.first_name = row['first_name'] || row['First Name'];
        newRow.last_name = row['last_name'] || row['Last Name'];
        newRow.class_id = row['class_id'] || row['Class ID'];
        // ... other student fields
      } else if (dataType === 'teacher') {
        newRow.teacher_code = row['teacher_code'] || row['Teacher ID'];
        newRow.first_name = row['first_name'] || row['First Name'];
        newRow.last_name = row['last_name'] || row['Last Name'];
        newRow.email = row['email'] || row['Email'];
        newRow.role = row['role'] || row['Role'] || 'teacher'; // Default role
        // ... other teacher fields
      }
      return newRow;
    });
    // Then stringify mappedData instead of rawData
    // raw_data_json: JSON.stringify(mappedData),
    ```

### Action 2.2: Refine `handleExport` in `Headteacher.jsx` (Mapping)

*   **Change:** Ensure `exportToCsv` uses a mapping to convert internal schema names (`first_name`, `last_name`, `email`) to user-friendly CSV headers (e.g., `First Name`, `Last Name`, `Email`). This is already partially handled by the `headers` array passed to `exportToCsv`, but ensure it's comprehensive for students and teachers.

---

## Phase 3: Edge Function Refinement (Backend - `process-staged-import`)

**Objective:** Ensure the Edge Function performs robust server-side validation and correctly inserts data into the cloud tables.

### Action 3.1: Review `process-staged-import` Edge Function

*   **Verify `dataType` usage:** Confirm `dataType` is correctly used to select `students_cloud` or `teachers_cloud`.
*   **Implement Robust Server-Side Validation:**
    *   For each record in `records`:
        *   **Required Fields:** Check for presence of mandatory fields (e.g., `student_code`, `first_name`, `last_name` for students; `teacher_code`, `first_name`, `last_name`, `email` for teachers). If missing, `throw new Error('Missing required field...')`.
        *   **Data Types:** Basic type checks (e.g., `email` format, `class_id` as UUID if applicable).
        *   **Uniqueness:** Before inserting, check if `student_code` or `teacher_code` already exists in the respective cloud table. If so, decide on strategy (skip, update, or error). For now, `insert` will throw a unique constraint error, which is acceptable.
*   **Schema Mapping:**
    *   **Students:** Ensure `studentsToInsert` correctly maps `record.student_code`, `record.first_name`, `record.last_name`, `record.class_id` to the `students_cloud` schema.
    *   **Teachers:** Ensure `teachersToInsert` correctly maps `record.teacher_code`, `record.first_name`, `record.last_name`, `record.email`, `record.role` to the `teachers_cloud` schema.
*   **Default Values:** Ensure default values like `status: 'enrolled'` for students and `approved: true` for teachers are correctly applied.
*   **Error Handling:** Ensure `if (error) throw error` correctly captures database errors.

---

## Phase 4: Sync Service Integration (Frontend/Backend - `syncService.js`)

**Objective:** Ensure the `syncService` correctly manages the lifecycle of staged imports.

### Action 4.1: `syncStagedImports` in `syncService.js`

*   **Review:** Ensure it correctly handles success/error responses from the `process-staged-import` Edge Function.
*   **Status Update:** Confirm `db.import_staging_local.update` to `synced` or `error` is correct.

### Action 4.2: Syncing Approved Students/Teachers (Cloud to Local)

*   **Review `syncStudents` and `syncTeachers`:** Ensure these functions correctly pull newly `enrolled` students and `approved` teachers from the cloud and update `students_local` and `teachers_local`. This is crucial for global consistency across devices.

---

## Phase 5: Testing & Verification

**Objective:** Provide clear instructions and sample data for thorough testing.

### Action 5.1: Create Test CSV Files

*   **`students.csv`:**
    ```csv
    student_code,first_name,last_name,class_id
    STU001,Alice,Smith,
    STU002,Bob,Johnson,
    STU003,Charlie,Brown,
    ```
    *(Note: `class_id` can be left blank if no classes are created yet. If you have a class UUID, use it.)*

*   **`teachers.csv`:**
    ```csv
    teacher_code,first_name,last_name,email,role
    TCH001,David,Lee,david.lee@example.com,teacher
    TCH002,Eve,Davis,eve.davis@example.com,teacher
    ```

### Action 5.2: Step-by-step Testing Instructions

1.  **Deploy the `process-staged-import` Edge Function:** Ensure it's deployed with the correct secrets.
2.  **Log in as Headteacher.**
3.  **Import `students.csv`:**
    *   Go to the "Student Management" tab.
    *   Click "Import Students".
    *   Select `students.csv`.
    *   Verify the preview in the modal.
    *   Click "Import".
    *   Go to the "Staging" tab. Verify the import is listed as "draft".
    *   Click "Approve". Verify status changes to "pending_sync".
    *   Wait for sync (or manually trigger if sync interval is long). Verify status changes to "synced".
    *   Check `students_cloud` table in Supabase. New students should be there.
    *   Check `students_local` table in Dexie (via browser dev tools). New students should be there.
4.  **Import `teachers.csv`:**
    *   Go to the "Teacher Management" tab.
    *   Click "Import Teachers".
    *   Select `teachers.csv`.
    *   Verify the preview in the modal.
    *   Click "Import".
    *   Go to the "Staging" tab. Verify the import is listed as "draft".
    *   Click "Approve". Verify status changes to "pending_sync".
    *   Wait for sync. Verify status changes to "synced".
    *   Check `teachers_cloud` table in Supabase. New teachers should be there.
    *   Check `teachers_local` table in Dexie. New teachers should be there.
5.  **Test with Malformed CSV (Optional):** Create a CSV with incorrect headers and verify that the local validation prevents staging.
6.  **Test Duplicate Codes (Optional):** Try importing a student/teacher with an existing `student_code`/`teacher_code` and observe the error handling.

---

This detailed plan addresses all aspects of the CSV import/export, from UI to backend, with a strong focus on schema alignment and validation.