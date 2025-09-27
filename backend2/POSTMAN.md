# Testing the Attendance Management API with Postman

This guide provides detailed instructions for testing all endpoints of the Attendance Management API using Postman.

## Table of Contents
- [Getting Started](#getting-started)
- [Authentication](#authentication)
- [Health Check](#health-check)
- [School Management](#school-management)
- [Class Management](#class-management)
- [Teacher Management](#teacher-management)
- [Student Management](#student-management)
- [Attendance Management](#attendance-management)
- [Reports](#reports)
- [Plan Management](#plan-management)
- [Gamification](#gamification)
- [Backup and Restore](#backup-and-restore)
- [Cloud Synchronization](#cloud-synchronization)
- [Tips for Efficient Testing](#tips-for-efficient-testing)

## Getting Started

### Setting Up Postman

1. **Download and Install Postman**:
   - Visit [postman.com](https://www.postman.com/downloads/) and download the version for your operating system.
   - Install and open Postman.

2. **Create a Workspace**:
   - Click on "Workspaces" in the top left and select "Create Workspace".
   - Name it "Attendance System" or any name you prefer.

### Creating a Collection

1. **Create a New Collection**:
   - Click the "Collections" tab in the sidebar.
   - Click the "+" button to create a new collection.
   - Name it "Attendance API".

2. **Add Folders for Organization**:
   - Right-click on the collection and select "Add Folder".
   - Create folders for each endpoint category (Schools, Classes, Teachers, etc.).

### Setting Environment Variables

1. **Create an Environment**:
   - Click the "Environments" tab in the sidebar.
   - Click the "+" button to create a new environment.
   - Name it "Development".

2. **Add Variables**:
   - Add a variable named `baseUrl` with the value `http://localhost:5000`.
   - Add variables for IDs you'll reuse, such as `schoolId`, `classId`, `teacherId`, `studentId`.

3. **Set the Environment**:
   - Select "Development" from the environment dropdown in the top right.

## Testing Workflows

Follow these steps in order to test the complete API workflow:

### 1. Authentication

#### Login

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/auth/login`
   - Headers: `Content-Type: application/json`
   - Body (raw JSON):
     ```json
     {
       "username": "{{teacherCode}}",
       "password": "password123"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "teacher_id",
     "role": "teacher",
     "teacher_code": "TCHR-001",
     "school_id": "school_id",
     "user_id": "user_id",
     "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   }
   ```

4. Save the token from the response:
   - Right-click on the token value in the response.
   - Select "Set as variable" > "Development" > "authToken".
   - Add it as a Bearer token to your future requests.

**Important Note on Authentication:** For demonstration purposes, the login endpoint currently accepts any password. In a production environment, robust password hashing and verification mechanisms must be implemented.

#### Verify Token

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/auth/verify`
   - Authorization: Type "Bearer Token", Token "{{authToken}}"

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "valid": true,
     "user": {
       "id": "teacher_id",
       "role": "teacher",
       "teacher_code": "TCHR-001",
       "school_id": "school_id"
     }
   }
   ```

#### Get User Profile

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/auth/profile`
   - Authorization: Type "Bearer Token", Token "{{authToken}}"

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "teacher_id",
     "email": "john@example.com",
     "full_name": "John Doe",
     "role": "teacher",
     "teacher_code": "TCHR-001",
     "school_id": "school_id"
   }
   ```

#### Change Password

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/auth/change-password`
   - Headers: `Content-Type: application/json`
   - Authorization: Type "Bearer Token", Token "{{authToken}}"
   - Body (raw JSON):
     ```json
     {
       "currentPassword": "password123",
       "newPassword": "newPassword456"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "message": "Password updated successfully"
   }
   ```

### 2. Health Check

1. Create a GET request to `{{baseUrl}}/health`.
2. Send the request to verify the API is running.
3. Expected response (status code: 200):
   ```json
   {
     "status": "ok",
     "cloud_sync": {
       "available": true,
       "last_checked": "2025-09-25T12:34:56.789Z"
     },
     "version": "1.0.0",
     "timestamp": "2025-09-25T12:34:56.789Z"
   }
   ```

### 3. School Management

#### Create a School

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/schools`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "name": "Test School"
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "school_id",
     "name": "Test School",
     "plan_code": "free",
     "created_at": "2025-09-24T12:34:56.789Z"
   }
   ```

4. Save the school ID from the response:
   - Right-click on the ID value in the response.
   - Select "Set as variable" > "Development" > "schoolId".

#### Get All Schools

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/schools`

2. Send the request.

3. Expected response (status code: 200):
   - Array of school objects, including the one you just created.

#### Get School by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/schools/{{schoolId}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "school_id",
     "name": "Test School",
     "plan_code": "free",
     "created_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Update a School

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/schools/{{schoolId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "name": "Test School Updated",
       "plan_code": "pro"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "school_id",
     "name": "Test School Updated",
     "plan_code": "pro",
     "created_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Delete a School

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/schools/{{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

### 4. Class Management

#### Create a Class

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/classes`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "name": "Class 1A",
       "school_id": "{{schoolId}}",
       "grade": "1",
       "section": "A",
       "room": "101",
       "schedule": "Mon, Wed, Fri 10:00-11:00"
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "class_id",
     "name": "Class 1A",
     "school_id": "school_id"
   }
   ```

4. Save the class ID from the response:
   - Right-click on the ID value in the response.
   - Select "Set as variable" > "Development" > "classId".

#### Get Classes for a School

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/classes?school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   - Array of class objects for the school.

#### Get Class by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/classes/{{classId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "class_id",
     "name": "Class 1A",
     "school_id": "school_id"
   }
   ```

#### Update a Class

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/classes/{{classId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "name": "Class 1A Updated",
       "grade": "2"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   - The updated class object.

#### Delete a Class

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/classes/{{classId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

### 5. Teacher Management

#### Register a Teacher

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/teachers`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "full_name": "John Doe",
       "email": "john@example.com",
       "school_id": "{{schoolId}}",
       "role": "teacher",
       "department": "Math",
       "password": "password123"
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "teacher_id",
     "teacher_code": "TCHR-001",
     "role": "teacher",
     "approved": false,
     "user_id": "user_id"
   }
   ```

4. Save the teacher ID and code:
   - Set `teacherId` to the teacher's ID.
   - Set `teacherCode` to the teacher's code.

#### Get All Teachers

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/teachers?school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   - Array of teacher objects for the school.

#### Get Teacher by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/teachers/{{teacherId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "teacher_id",
     "teacher_code": "TCHR-001",
     "role": "teacher",
     "approved": true,
     "school_id": "school_id"
   }
   ```

#### Approve a Teacher

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/teachers/{{teacherId}}/approve`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "teacher_id",
     "teacher_code": "TCHR-001",
     "role": "teacher",
     "approved": true,
     "school_id": "school_id"
   }
   ```

#### Update a Teacher

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/teachers/{{teacherId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "full_name": "John Doe Updated",
       "email": "john.doe.updated@example.com"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   - The updated teacher object.

#### Delete a Teacher

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/teachers/{{teacherId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

### 6. Student Management

#### Add a Student

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/students`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "class_id": "{{classId}}",
       "school_id": "{{schoolId}}",
       "first_name": "John",
       "last_name": "Doe",
       "is_active": true,
       "enrolled_at": "2025-09-01"
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "student_id",
     "student_code": "STU-001",
     "class_id": "class_id",
     "school_id": "school_id",
     "first_name": "John",
     "last_name": "Doe",
     "is_active": true,
     "enrolled_at": "2025-09-01"
   }
   ```

4. Save the student ID and code:
   - Set `studentId` to the student's ID.
   - Set `studentCode` to the student's code.

#### Get Students for a Class

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/students?class_id={{classId}}` or `{{baseUrl}}/students?school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   - Array of student objects for the class or school.
#### Get Student by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/students/{{studentId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "student_id",
     "student_code": "STU-001",
     "class_id": "class_id",
     "school_id": "school_id"
   }
   ```

#### Update a Student

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/students/{{studentId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "class_id": "{{classId}}",
       "first_name": "John Updated",
       "last_name": "Doe Updated"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   - The updated student object.

#### Delete a Student

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/students/{{studentId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

### 7. Attendance Management

#### Mark Attendance for a Student

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/attendance/mark`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "student_code": "{{studentCode}}",
       "date": "2025-09-24",
       "status": "present",
       "notes": "Arrived on time.",
       "class_id": "{{classId}}",
       "school_id": "{{schoolId}}"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "attendance_id",
     "student_code": "STU-001",
     "teacher_code": "TCHR-001",
     "date": "2025-09-24",
     "status": "present",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Mark Bulk Attendance

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/attendance/mark/bulk?date=2025-09-24&class_id={{classId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     [
       { "student_code": "{{studentCode}}", "status": "present", "notes": "Optional notes" }
     ]
     ```

2. Send the request.

3. Expected response (status code: 200 or 207 for partial success):
   - Array of attendance record objects, or an object with success_count and conflicts if partial success.

*Note: The `school_id` and `teacher_code` are derived from the authenticated user's token.*

#### Get Attendance Records

*Note: The school_id filter is implicitly applied based on the authenticated user's token.*

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/attendance?class_id={{classId}}&date=2025-09-24` OR `{{baseUrl}}/attendance?student_code={{studentCode}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   - Array of attendance records for the specified class and date, or for the specified student.
#### Update an Attendance Record

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/attendance/{{attendanceId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "status": "late",
       "notes": "Arrived 15 minutes late.",
       "date": "2025-09-24"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   - The updated attendance record object.

#### Delete an Attendance Record

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/attendance/{{attendanceId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

### 8. Reports

#### Get Class Report

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/reports/class/{{classId}}?from=2025-09-01&to=2025-09-30`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "class_id": "class_id",
     "class_name": "Class 1A",
     "date_range": { "from": "2025-09-01", "to": "2025-09-30" },
     "student_stats": [...],
     "class_average": { "attendance_rate": "95.00" }
   }
   ```

#### Get Student Report

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/reports/student/{{studentId}}` (where `{{studentId}}` is the student's UUID)
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "student_code": "STU-001",
     "student_id": "student_uuid",
     "class_name": "Class 1A",
     "attendance_records": [...],
     "stats": {
       "present": 1,
       "absent": 0,
       "late": 0,
       "total_days": 1,
       "attendance_rate": "100.00"
     }
   }
   ```

### 9. Plan Management

#### Get School's Plan Info

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/admin/plan/{{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "school_id": "school_id",
     "school_name": "Test School",
     "current_plan": "free",
     "limits": {
       "max_students": 50,
       "max_teachers": 5,
       "max_classes": 3,
       "features": ["basic_attendance", "basic_reports"]
     },
     "usage": {
       "students": 1,
       "teachers": 2,
       "classes": 1
     },
     "status": {
       "exceeded": false,
       "warnings": []
     }
   }
   ```

#### Get All Available Plans

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/admin/plans`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "plan_code": "free",
       "name": "Free Plan",
       "description": "Basic attendance tracking for small schools",
       "limits": {
         "max_students": 50,
         "max_teachers": 5,
         "max_classes": 3,
         "features": ["basic_attendance", "basic_reports"]
       }
     },
     {
       "plan_code": "pro",
       "name": "Pro Plan",
       "description": "Standard attendance tracking with additional reporting and gamification",
       "limits": {
         "max_students": 200,
         "max_teachers": 20,
         "max_classes": 10,
         "features": ["basic_attendance", "advanced_reports", "data_export", "gamification"]
       }
     }
   ]
   ```

#### Update School's Plan

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/admin/plan/{{schoolId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "plan_code": "pro"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   - Updated plan info object with plan_code set to "pro".

### 10. Gamification

#### Get Teacher Leaderboard

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/gamification/teacher-leaderboard?school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "school_id": "school_id",
     "leaderboard": [
       {
         "teacher_code": "TCHR-001",
         "role": "teacher",
         "stats": {
           "total_records": 1,
           "latest_submission": "2025-09-24T12:34:56.789Z",
           "streak": 1
         }
       }
     ],
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Get Class Charts

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/gamification/class/{{classId}}/charts?period=month`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "class_id": "class_id",
     "class_name": "Class 1A",
     "period": "month",
     "date_range": { "from": "2025-08-24", "to": "2025-09-24" },
     "daily_data": [...],
     "trends": {
       "attendance_rate": { "trend": "stable", "value": "100.00" },
       "present_rate": { "trend": "stable", "value": "100.00" },
       "absent_rate": { "trend": "stable", "value": "0.00" }
     }
   }
   ```

### 11. Backup and Restore

#### Export Attendance as CSV

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/backup/csv?class_id={{classId}}&from=2025-09-01&to=2025-09-30`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   - A CSV file download with attendance data.

#### Import Attendance from CSV

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/backup/restore?school_id={{schoolId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "csv": "DATE,STUDENT_CODE,STATUS,MARKED_BY,UPDATED_AT\n2025-09-25,{{studentCode}},present,{{teacherCode}},2025-09-25T12:34:56.789Z"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "imported": 1,
     "errors": [],
     "total": 1
   }
   ```

### 12. Cloud Synchronization

#### Check Sync Status

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/sync/status`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "success": true,
     "cloud": {
       "available": true,
       "last_checked": "2025-09-24T12:34:56.789Z"
     },
     "pending_changes": 3,
     "status": "ready"
   }
   ```

#### Push Local Changes to Cloud

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/sync/push`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "success": true,
     "message": "Sync to cloud completed",
     "total": 15,
     "synced": 15,
     "by_entity": {
       "schools": 1,
       "classes": 2,
       "teachers": 3,
       "students": 5,
       "attendance": 3,
       "auditLogs": 1
     }
   }
   ```

4. Expected response with partial success (status code: 207):
   ```json
   {
     "success": false,
     "message": "Sync to cloud completed with some errors",
     "total": 15,
     "synced": 14,
     "failed": 1,
     "by_entity": {
       "schools": 1,
       "classes": 2,
       "teachers": 3,
       "students": 4,
       "attendance": 3,
       "auditLogs": 1
     },
     "errors": [
       {
         "entity": "student",
         "id": "student-123",
         "error": "Record already exists"
       }
     ]
   }
   ```

5. Expected error response if Supabase is unavailable (status code: 503):
   ```json
   {
     "success": false,
     "error": "Cloud sync unavailable",
     "message": "Supabase connection is currently unavailable. Please try again later."
   }
   ```

#### Pull Cloud Changes to Local

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/sync/pull`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "success": true,
     "message": "Sync from cloud completed successfully"
   }
   ```

4. Expected response with conflicts (status code: 200):
   ```json
   {
     "success": true,
     "message": "Sync from cloud completed with conflicts",
     "conflicts": 2,
     "details": [
       {
         "type": "attendance",
         "student_code": "STU-001",
         "date": "2025-09-24",
         "resolution": "latest_wins"
       }
     ]
   }
   ```

#### Sync Single Item to Cloud

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/sync/push/item`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "entity": "student",
       "operation": "insert",
       "data": {
         "id": "student_id",
         "student_code": "STU-001",
         "class_id": "class_id",
         "school_id": "school_id"
       }
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "success": true,
     "message": "Successfully synced student",
     "result": {
       "id": "student_id",
       "student_code": "STU-001"
     }
   }
   ```

4. Expected error response if Supabase is unavailable (status code: 503):
   ```json
   {
     "success": false,
     "error": "Cloud sync unavailable",
     "message": "Supabase connection is currently unavailable. Please try again later."
   }
   ```

### 13. Tips for Efficient Testing

1. **Using Environment Variables**:
   - After each creation request, right-click on the ID in the response and select "Set as variable" to update your environment variables automatically.
   - This makes it easy to chain requests without manually copying IDs.

2. **Using Tests**:
   - Add test scripts to automatically extract and set environment variables:
     ```javascript
     // Example: Extract schoolId from response
     var jsonData = pm.response.json();
     pm.environment.set("schoolId", jsonData.id);
     ```

3. **Creating Test Suites**:
   - Use the "Collection Runner" feature to run multiple requests in sequence.
   - Set up a collection-level test script to validate responses.

4. **Viewing Responses**:
   - Use the "Pretty" tab to view formatted JSON.
   - Use the "Test Results" tab to see if your tests passed.

5. **Handling Errors**:
   - Check the response status code and body for error details.
   - Use the console in Postman to debug issues.
