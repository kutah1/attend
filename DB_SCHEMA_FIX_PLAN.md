
# Database Schema and Model Fix Plan

This plan outlines the steps to resolve the inconsistencies between the database schema defined in `update.md` and the backend models.

## 1. Align Model Names with Schema

*   **Objective:** Rename the `teachers` and `students` tables in the models to match the `teachers_cloud` and `students_cloud` tables in the schema.
*   **Action:**
    *   In `backend2/models/Teacher.js`, replace all instances of `teachers` with `teachers_cloud`.
    *   In `backend2/models/Student.js`, replace all instances of `students` with `students_cloud`.

## 2. Remove PII Fields from Cloud Models

*   **Objective:** Remove Personally Identifiable Information (PII) from the `Teacher.js` and `Student.js` models to align with the non-PII `teachers_cloud` and `students_cloud` tables.
*   **Action:**
    *   In `backend2/models/Teacher.js`, remove the `full_name`, `email`, and `phone` fields from the `create` method.
    *   In `backend2/models/Student.js`, remove the `first_name` and `last_name` fields from the `create` method.

## 3. Add `slug` to School Model

*   **Objective:** Add the `slug` field to the `School.js` model to match the `schools` table schema.
*   **Action:**
    *   In `backend2/models/School.js`, add the `slug` field to the `create` method. The value should be generated from the school name (e.g., by converting to lowercase and replacing spaces with hyphens).

## 4. Correct `user_id` in Teacher Model

*   **Objective:** Ensure the `user_id` is correctly handled in the `Teacher.js` model.
*   **Action:**
    *   The `user_id` is already being inserted in `Teacher.js`, which is correct according to the `teachers_cloud` schema in `update.md`. No change is needed here, but it's important to confirm this during implementation.

## 5. Add Missing Fields to Attendance Model

*   **Objective:** Add the `school_id` and `class_id` fields to the `markAttendance` method in the `Attendance.js` model.
*   **Action:**
    *   In `backend2/models/Attendance.js`, modify the `markAttendance` method to include `school_id` and `class_id` when creating a new attendance record.

## 6. Review and Update Controllers

*   **Objective:** After updating the models, review and update the corresponding controllers (`adminController.js`, `studentController.js`, `teacherController.js`, etc.) to ensure they are correctly passing data to the models.
*   **Action:**
    *   Inspect each controller to verify that the data passed to the model methods matches the updated model schemas.

## 7. Run Migrations and Test

*   **Objective:** Apply the schema changes to the database and test the application to ensure everything is working correctly.
*   **Action:**
    *   Create a new migration file to update the database schema.
    *   Run the migration.
    *   Run the existing tests and add new tests to cover the changes.

Once these steps are completed, the backend models will be aligned with the database schema, and we can then proceed with the `FIX_PLAN.md`.
