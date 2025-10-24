# API Documentation and Database Schema

## Database Tables

### Teachers Table (teachers_local)
```sql
CREATE TABLE teachers_local (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  teacher_code TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('teacher', 'headteacher', 'admin')),
  password_hash TEXT NOT NULL,
  reset_token TEXT,
  reset_token_expires INTEGER,
  approved INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  is_deleted INTEGER DEFAULT 0,
  FOREIGN KEY (school_id) REFERENCES schools_local(id)
);
```

### Schools Table (schools_local)
```sql
CREATE TABLE schools_local (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  plan_code TEXT NOT NULL DEFAULT 'FREE',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  is_deleted INTEGER DEFAULT 0
);
```

### Students Table (students_local)
```sql
CREATE TABLE students_local (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  class_id TEXT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  student_code TEXT UNIQUE NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  is_deleted INTEGER DEFAULT 0,
  FOREIGN KEY (school_id) REFERENCES schools_local(id),
  FOREIGN KEY (class_id) REFERENCES classes_local(id)
);
```

### Classes Table (classes_local)
```sql
CREATE TABLE classes_local (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  name TEXT NOT NULL,
  class_code TEXT UNIQUE NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  is_deleted INTEGER DEFAULT 0,
  FOREIGN KEY (school_id) REFERENCES schools_local(id)
);
```

### Attendance Table (attendance)
```sql
CREATE TABLE attendance (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  class_id TEXT,
  student_code TEXT NOT NULL,
  teacher_code TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
  notes TEXT,
  local_updated_at TEXT NOT NULL,
  server_updated_at TEXT,
  approved_by TEXT,
  conflict_version INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  is_deleted INTEGER DEFAULT 0,
  FOREIGN KEY (school_id) REFERENCES schools_local(id),
  FOREIGN KEY (class_id) REFERENCES classes_local(id),
  FOREIGN KEY (student_code) REFERENCES students_local(student_code),
  FOREIGN KEY (teacher_code) REFERENCES teachers_local(teacher_code)
);
```

### Audit Logs Table (audit_logs)
```sql
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (school_id) REFERENCES schools_local(id)
);
```

### Usage Counters Table (usage_counters)
```sql
CREATE TABLE usage_counters (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL,
  counter_name TEXT NOT NULL,
  counter_value INTEGER DEFAULT 0,
  reset_date TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (school_id) REFERENCES schools_local(id)
);
```

### Indexes
```sql
CREATE INDEX idx_teachers_school ON teachers_local(school_id);
CREATE INDEX idx_teachers_email ON teachers_local(email);
CREATE INDEX idx_teachers_code ON teachers_local(teacher_code);
CREATE INDEX idx_students_school ON students_local(school_id);
CREATE INDEX idx_students_class ON students_local(class_id);
CREATE INDEX idx_students_code ON students_local(student_code);
CREATE INDEX idx_classes_school ON classes_local(school_id);
CREATE INDEX idx_attendance_student ON attendance(student_code);
CREATE INDEX idx_attendance_date ON attendance(date);
CREATE INDEX idx_attendance_school ON attendance(school_id);
CREATE INDEX idx_attendance_class ON attendance(class_id);
```

## API Endpoints and Usage

### 14. Authentication Management

#### Register a New Headteacher (with School Creation)

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/auth/register/headteacher`
   - Headers: `Content-Type: application/json`
   - Body (raw JSON):
     ```json
     {
       "first_name": "John",
       "last_name": "Smith",
       "email": "john.smith@school.edu",
       "password": "#..4s//ePcure_password",
       "school": {
         "name": "Smith Academy",
         "slug": "smith-academy",
         "plan_code": "FREE"
       }
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
     ```json
     {
       "message": "Headteacher and school created successfully",
       "school": {
         "id": "school_uuid",
         "name": "Smith Academy",
         "slug": "smith-academy",
         "plan_code": "FREE"
       },
       "headteacher": {
         "id": "teacher_uuid",
         "teacher_code": "HT123ABC",
         "first_name": "John",
         "last_name": "Smith",
         "email": "john.smith@school.edu",
         "role": "headteacher",
         "approved": 1
       },
       "token": "jwt_token_for_immediate_login"
     }
     ```#### User Login

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/auth/login`
   - Headers: `Content-Type: application/json`
   - Body (raw JSON):
     ```json
     {
       "teacher_code": "teacher_code",
       "password": "yourpassword"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "user_id",
     "role": "teacher",
     "email": "user@example.com",
     "teacher_code": "teacher_code",
     "school_id": "school_id",
     "first_name": "John",
     "last_name": "Smith",
     "approved": 1,
     "token": "jwt_token_here"
   }
   ```

#### Verify Token

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/auth/verify`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "valid": true,
     "user": {
       "id": "user_id",
       "role": "teacher",
       "school_id": "school_id",
       "teacher_code": "teacher_code"
     }
   }
   ```

#### Get User Profile

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/auth/profile`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "user_id",
     "email": "user@example.com",
     "full_name": "John Doe",
     "role": "teacher",
     "teacher_code": "teacher_code",
     "school_id": "school_id"
   }
   ```

#### Change Password

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/auth/change-password`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "currentPassword": "your_old_password",
       "newPassword": "your_new_password"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "message": "Password updated successfully"
   }
   ```

#### Forgot Password

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/auth/forgot-password`
   - Headers: `Content-Type: application/json`
   - Body (raw JSON):
     ```json
     {
       "email": "user@example.com"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "message": "Password reset email sent"
   }
   ```

#### Reset Password

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/auth/reset-password`
   - Headers: `Content-Type: application/json`
   - Body (raw JSON):
     ```json
     {
       "token": "reset_token_from_email",
       "newPassword": "your_new_password"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "message": "Password has been reset successfully"
   }
   ```

### 15. Backup/Restore Management

#### Export Attendance Data as CSV

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/backup/csv?class_id={{classId}}&from=2025-09-01&to=2025-09-30`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```csv
   student_code,first_name,last_name,status,date,teacher_code
   S001,John,Doe,present,2025-09-01,T001
   S002,Jane,Smith,absent,2025-09-01,T001
   ```

#### Import Attendance Data from CSV

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/backup/restore?school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`, `Content-Type: text/csv`
   - Body (raw text):
     ```csv
     student_code,status,date,teacher_code
     S001,present,2025-09-01,T001
     S002,absent,2025-09-01,T001
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "message": "CSV import processed",
     "totalRecords": 2,
     "successfulImports": 2,
     "failedImports": 0,
     "errors": []
   }
   ```

### 16. Class Management

#### Create a New Class

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/classes`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "school_id": "school_id",
       "name": "Class A",
       "grade": "10",
       "section": "A",
       "room": "101",
       "schedule": "MWF"
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "class_id",
     "school_id": "school_id",
     "name": "Class A",
     "grade": "10",
     "section": "A",
     "room": "101",
     "schedule": "MWF",
     "is_deleted": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Get All Classes

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/classes?school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "class_id",
       "school_id": "school_id",
       "name": "Class A",
       "grade": "10",
       "section": "A",
       "room": "101",
       "schedule": "MWF"
     }
   ]
   ```

#### Get a Specific Class by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/classes/{{classId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "class_id",
     "school_id": "school_id",
     "name": "Class A",
     "grade": "10",
     "section": "A",
     "room": "101",
     "schedule": "MWF"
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
       "name": "Class B",
       "grade": "11"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "class_id",
     "school_id": "school_id",
     "name": "Class B",
     "grade": "11",
     "section": "A",
     "room": "101",
     "schedule": "MWF",
     "is_deleted": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Delete a Class

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/classes/{{classId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

#### Export Students by Class

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/classes/{{classId}}/students/export`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 202):
   ```json
   {
     "message": "Student export initiated successfully",
     "job_id": "export_job_id"
   }
   ```

### 17. Gamification Management

#### Get Teacher Leaderboard

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/gamification/teacher-leaderboard?school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "teacher_code": "teacher_code_1",
       "first_name": "John",
       "last_name": "Doe",
       "total_marks": 150,
       "rank": 1
     },
     {
       "teacher_code": "teacher_code_2",
       "first_name": "Jane",
       "last_name": "Smith",
       "total_marks": 120,
       "rank": 2
     }
   ]
   ```

#### Get Class Charts

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/gamification/class/{{classId}}/charts?period=monthly`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "class_name": "Class A",
     "attendance_rate": 95.5,
     "student_performance": [
       {
         "student_code": "student_code_1",
         "attendance_percentage": 98
       },
       {
         "student_code": "student_code_2",
         "attendance_percentage": 92
       }
     ]
   }
   ```

### 18. Health Check

#### Get Health Status

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/health`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "status": "ok",
     "cloud_sync": {
       "available": true,
       "last_checked": "2025-09-24T12:34:56.789Z"
     },
     "version": "1.0.0",
     "timestamp": "2025-09-24T12:34:56.789Z"
   }
   ```

### 19. Report Management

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
     "class_name": "Class A",
     "total_students": 30,
     "report_period": "2025-09-01 to 2025-09-30",
     "attendance_summary": {
       "present": 25,
       "absent": 3,
       "late": 2
     },
     "student_attendance": [
       {
         "student_id": "student_id_1",
         "first_name": "John",
         "last_name": "Doe",
         "present_days": 20,
         "absent_days": 1,
         "late_days": 0
       }
     ]
   }
   ```

#### Get Student Report

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/reports/student/{{studentId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "student_id": "student_id",
     "first_name": "John",
     "last_name": "Doe",
     "school_id": "school_id",
     "report_period": "2025-09-01 to 2025-09-30",
     "attendance_summary": {
       "present": 20,
       "absent": 1,
       "late": 0
     },
     "attendance_details": [
       {
         "date": "2025-09-01",
         "status": "present",
         "class_name": "Class A"
       }
     ]
   }
   ```

#### Get Dashboard Summary

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/reports/dashboard-summary?school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "total_students": 100,
     "total_teachers": 10,
     "total_classes": 5,
     "today_attendance_rate": 92.5,
     "recent_absences": [
       {
         "student_id": "student_id_1",
         "first_name": "John",
         "last_name": "Doe",
         "date": "2025-09-24",
         "status": "absent"
       }
     ]
   }
   ```

### 20. School Management

#### Create a New School

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/schools`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "name": "New School",
       "slug": "new-school-slug",
       "plan_code": "FREE"
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "school_id",
     "slug": "new-school-slug",
     "name": "New School",
     "plan_code": "FREE",
     "is_deleted": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Get All Schools

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/schools`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "school_id",
       "slug": "school-a",
       "name": "School A",
       "plan_code": "FREE",
       "is_deleted": 0,
       "created_at": "2025-09-24T12:34:56.789Z",
       "updated_at": "2025-09-24T12:34:56.789Z"
     }
   ]
   ```

#### Get a Specific School by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/schools/{{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "school_id",
     "slug": "school-a",
     "name": "School A",
     "plan_code": "FREE",
     "is_deleted": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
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
       "name": "Updated School Name"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "school_id",
     "slug": "school-a",
     "name": "Updated School Name",
     "plan_code": "FREE",
     "is_deleted": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Delete a School

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/schools/{{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

#### Export Students by School

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/schools/{{schoolId}}/students/export`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```csv
   student_code,first_name,last_name,status
   S001,John,Doe,enrolled
   S002,Jane,Smith,enrolled
   ```

#### Bulk Import Classes by School

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/schools/{{schoolId}}/classes/import`
   - Headers: `Authorization: Bearer {{authToken}}`, `Content-Type: multipart/form-data`
   - Body: Select `form-data` and add a key `csvFile` with type `File`, then select your CSV file.

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "message": "Classes import started"
   }
   ```

#### Bulk Import Teachers by School

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/schools/{{schoolId}}/teachers/import`
   - Headers: `Authorization: Bearer {{authToken}}`, `Content-Type: multipart/form-data`
   - Body: Select `form-data` and add a key `csvFile` with type `File`, then select your CSV file.

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "message": "Teachers import started"
   }
   ```

### 21. Student Management

#### Create a New Student

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/students`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "school_id": "school_id",
       "class_id": "class_id",
       "first_name": "John",
       "last_name": "Doe",
       "student_code": "S001",
       "status": "enrolled"
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "student_id",
     "student_code": "S001",
     "school_id": "school_id",
     "class_id": "class_id",
     "first_name": "John",
     "last_name": "Doe",
     "status": "enrolled",
     "is_deleted": 0,
     "enrolled_at": "2025-09-24T12:34:56.789Z",
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Get All Students

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/students?school_id={{schoolId}}&class_id={{classId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "student_id",
       "student_code": "S001",
       "school_id": "school_id",
       "class_id": "class_id",
       "first_name": "John",
       "last_name": "Doe",
       "status": "enrolled",
       "is_deleted": 0,
       "enrolled_at": "2025-09-24T12:34:56.789Z",
       "created_at": "2025-09-24T12:34:56.789Z",
       "updated_at": "2025-09-24T12:34:56.789Z"
     }
   ]
   ```

#### Get a Specific Student by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/students/{{studentId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "student_id",
     "student_code": "S001",
     "school_id": "school_id",
     "class_id": "class_id",
     "first_name": "John",
     "last_name": "Doe",
     "status": "enrolled",
     "is_deleted": 0,
     "enrolled_at": "2025-09-24T12:34:56.789Z",
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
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
       "status": "graduated"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "student_id",
     "student_code": "S001",
     "school_id": "school_id",
     "class_id": "class_id",
     "first_name": "John",
     "last_name": "Doe",
     "status": "graduated",
     "is_deleted": 0,
     "enrolled_at": "2025-09-24T12:34:56.789Z",
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Delete a Student

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/students/{{studentId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

#### Bulk Import Students from CSV

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/students/import`
   - Headers: `Authorization: Bearer {{authToken}}`, `Content-Type: multipart/form-data`
   - Body: Select `form-data` and add a key `csvFile` with type `File`, then select your CSV file.

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "message": "Student import initiated successfully",
     "staging_id": "import_staging_id"
   }
   ```

### 22. Sync Management

#### Trigger Manual Sync (Push Local to Cloud)

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/sync/push`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200 or 207):
   ```json
   {
     "success": true,
     "message": "Sync to cloud completed",
     "total": 5,
     "synced": 5,
     "by_entity": {
       "attendance": {"synced": 3, "failed": 0},
       "students": {"synced": 2, "failed": 0}
     }
   }
   ```
   Or (if some errors occurred):
   ```json
   {
     "success": false,
     "message": "Sync to cloud completed with some errors",
     "total": 5,
     "synced": 4,
     "failed": 1,
     "by_entity": {
       "attendance": {"synced": 3, "failed": 0},
       "students": {"synced": 1, "failed": 1}
     },
     "errors": [
       {
         "entity": "students",
         "id": "student_id_failed",
         "error": "Error message"
       }
     ]
   }
   ```

#### Sync a Single Item to the Cloud

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/sync/push/item`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "entity": "attendance",
       "operation": "insert",
       "data": {
         "id": "attendance_id",
         "school_id": "school_id",
         "student_code": "student_code",
         "date": "2025-09-24",
         "status": "present"
       }
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "success": true,
     "message": "Successfully synced attendance",
     "result": {}
   }
   ```

#### Trigger Manual Sync (Pull Cloud to Local)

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
   Or (if conflicts occurred):
   ```json
   {
     "success": true,
     "message": "Sync from cloud completed with conflicts",
     "conflicts": 1,
     "details": [
       {
         "entity": "attendance",
         "id": "attendance_id",
         "local_data": {}, 
         "cloud_data": {}
       }
     ]
   }
   ```

#### Get Sync Status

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
     "pending_changes": 0,
     "status": "ready"
   }
   ```

### 23. Teacher Management

#### Register a New Teacher

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/teachers`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "school_id": "school_id",
       "first_name": "Jane",
       "last_name": "Doe",
       "teacher_code": "T001",
       "role": "teacher"
     }
     ```

2. Send the request.

   ```json
   {
     "id": "teacher_id",
     "teacher_code": "T001",
     "first_name": "Jane",
     "last_name": "Doe",
     "role": "teacher",
     "approved": false,
     "is_deleted": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Get All Teachers

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/teachers?school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "teacher_id",
       "teacher_code": "T001",
       "school_id": "school_id",
       "first_name": "Jane",
       "last_name": "Doe",
       "role": "teacher",
       "approved": false,
       "is_deleted": 0,
       "created_at": "2025-09-24T12:34:56.789Z",
       "updated_at": "2025-09-24T12:34:56.789Z"
     }
   ]
   ```

#### Get a Specific Teacher by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/teachers/{{teacherId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "teacher_id",
     "teacher_code": "T001",
     "school_id": "school_id",
     "first_name": "Jane",
     "last_name": "Doe",
     "role": "teacher",
     "approved": false,
     "is_deleted": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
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
     "teacher_code": "T001",
     "school_id": "school_id",
     "first_name": "Jane",
     "last_name": "Doe",
     "role": "teacher",
     "approved": true,
     "is_deleted": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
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
       "first_name": "Janet"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "teacher_id",
     "school_id": "school_id",
     "first_name": "Janet",
     "last_name": "Doe",
     "teacher_code": "T001",
     "approved": true
   }
   ```

#### Delete a Teacher

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/teachers/{{teacherId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

### 24. Admin Management (Plans)

#### Get Plan Information for a School

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/admin/plan/{{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "school_id": "school_id",
     "plan_code": "FREE",
     "start_date": "2025-01-01T00:00:00.000Z",
     "end_date": "2026-01-01T00:00:00.000Z",
     "status": "active"
   }
   ```

#### Update a School's Plan

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/admin/plan/{{schoolId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "plan_code": "PRO"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "school_id": "school_id",
     "plan_code": "PRO",
     "start_date": "2025-01-01T00:00:00.000Z",
     "end_date": "2026-01-01T00:00:00.000Z",
     "status": "active"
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
       "plan_code": "FREE",
       "name": "Free Plan",
       "description": "Basic features",
       "limits": {
         "max_students": 50,
         "max_teachers": 2,
         "max_classes": 3,
         "features": ["basic_reporting"]
       },
       "recommended": false,
       "popular": true
     },
     {
       "plan_code": "PRO",
       "name": "Pro Plan",
       "description": "Advanced features",
       "limits": {
         "max_students": 500,
         "max_teachers": 20,
         "max_classes": 30,
         "features": ["advanced_reporting", "gamification"]
       },
       "recommended": true,
       "popular": false
     }
   ]
   ```

### 26. Attendance Management

#### Mark Attendance for a Single Student

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/attendance/mark`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "student_code": "student_code",
       "status": "present",
       "date": "2025-09-24",
       "class_id": "class_id",
       "notes": "",
       "local_updated_at": "2025-09-24T12:00:00.000Z"
     }
     ```

2. Send the request.

3. Expected response (status code: 200 or 409 for conflict):
   ```json
   {
     "id": "attendance_id",
     "school_id": "school_id",
     "class_id": "class_id",
     "student_code": "student_code",
     "teacher_code": "teacher_code",
     "date": "2025-09-24",
     "status": "present",
     "notes": "",
     "local_updated_at": "2025-09-24T12:00:00.000Z",
     "server_updated_at": "2025-09-24T12:00:00.000Z",
     "approved_by": null,
     "conflict_version": 0,
     "is_deleted": 0
   }
   ```
   Or (if conflict):
   ```json
   {
     "error": "conflict",
     "current": {
       "id": "existing_attendance_id",
       "school_id": "school_id",
       "class_id": "class_id",
       "student_code": "student_code",
       "teacher_code": "teacher_code",
       "date": "2025-09-24",
       "status": "absent",
       "notes": "",
       "local_updated_at": "2025-09-24T11:00:00.000Z",
       "server_updated_at": "2025-09-24T11:00:00.000Z",
       "approved_by": null,
       "conflict_version": 0,
       "is_deleted": 0
     }
   }
   ```

#### Mark Attendance for Multiple Students (Bulk)

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/attendance/mark/bulk`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "date": "2025-09-24",
       "class_id": "class_id",
       "local_updated_at": "2025-09-24T12:00:00.000Z",
       "records": [
         {
           "student_code": "student_code_1",
           "status": "present",
           "notes": ""
         },
         {
           "student_code": "student_code_2",
           "status": "absent",
           "notes": "Sick"
         }
       ]
     }
     ```

2. Send the request.

3. Expected response (status code: 200 or 409 for conflict):
   ```json
   [
     {
       "id": "attendance_id_1",
       "school_id": "school_id",
       "class_id": "class_id",
       "student_code": "student_code_1",
       "teacher_code": "teacher_code",
       "date": "2025-09-24",
       "status": "present",
       "notes": "",
       "local_updated_at": "2025-09-24T12:00:00.000Z",
       "server_updated_at": "2025-09-24T12:00:00.000Z",
       "approved_by": null,
       "conflict_version": 0,
       "is_deleted": 0
     },
     {
       "id": "attendance_id_2",
       "school_id": "school_id",
       "class_id": "class_id",
       "student_code": "student_code_2",
       "teacher_code": "teacher_code",
       "date": "2025-09-24",
       "status": "absent",
       "notes": "Sick",
       "local_updated_at": "2025-09-24T12:00:00.000Z",
       "server_updated_at": "2025-09-24T12:00:00.000Z",
       "approved_by": null,
       "conflict_version": 0,
       "is_deleted": 0
     }
   ]
   ```
   Or (if conflict):
   ```json
   {
     "error": "conflict",
     "success_count": 1,
     "conflicts": [
       {
         "student_code": "student_code_2",
         "conflict": {
           "id": "existing_attendance_id",
           "school_id": "school_id",
           "class_id": "class_id",
           "student_code": "student_code_2",
           "teacher_code": "teacher_code",
           "date": "2025-09-24",
           "status": "present",
           "notes": "",
           "local_updated_at": "2025-09-24T11:00:00.000Z",
           "server_updated_at": "2025-09-24T11:00:00.000Z",
           "approved_by": null,
           "conflict_version": 0,
           "is_deleted": 0
         }
       }
     ]
   }
   ```

#### Get Attendance Records

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/attendance?date=2025-09-24&class_id={{classId}}&student_code={{studentCode}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "attendance_id",
       "school_id": "school_id",
       "class_id": "class_id",
       "student_code": "student_code",
       "teacher_code": "teacher_code",
       "date": "2025-09-24",
       "status": "present",
       "notes": "",
       "local_updated_at": "2025-09-24T12:00:00.000Z",
       "server_updated_at": "2025-09-24T12:00:00.000Z",
       "approved_by": null,
       "conflict_version": 0,
       "is_deleted": 0
     }
   ]
   ```

#### Update an Attendance Record

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/attendance/{{attendanceId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "status": "late",
       "notes": "Arrived 15 minutes late",
       "date": "2025-09-24",
       "approved_by": "teacher_id",
       "conflict_version": 1,
       "is_deleted": 0,
       "local_updated_at": "2025-09-24T12:30:00.000Z"
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "attendance_id",
     "school_id": "school_id",
     "class_id": "class_id",
     "student_code": "student_code",
     "teacher_code": "teacher_code",
     "date": "2025-09-24",
     "status": "late",
     "notes": "Arrived 15 minutes late",
     "local_updated_at": "2025-09-24T12:30:00.000Z",
     "server_updated_at": "2025-09-24T12:30:00.000Z",
     "approved_by": "teacher_id",
     "conflict_version": 1,
     "is_deleted": 0
   }
   ```

#### Delete an Attendance Record

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/attendance/{{attendanceId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

### 25. Admin Management (Imports)

#### Get All Import Staging Records

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/admin/imports?school_id={{schoolId}}&status=pending_sync&data_type=student`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "import_id",
       "school_id": "school_id",
       "upload_timestamp": "2025-09-24T12:34:56.789Z",
       "data_type": "student",
       "raw_data_json": "[{"first_name": "John", "last_name": "Doe", "student_code": "S001"}]",
       "status": "pending_sync",
       "error_details": null,
       "created_by": "teacher_code"
     }
   ]
   ```

#### Get Specific Import Staging Record by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/admin/imports/{{importId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "import_id",
     "school_id": "school_id",
     "upload_timestamp": "2025-09-24T12:34:56.789Z",
     "data_type": "student",
     "raw_data_json": "[{"first_name": "John", "last_name": "Doe", "student_code": "S001"}]",
     "status": "pending_sync",
     "error_details": null,
     "created_by": "teacher_code"
   }
   ```

#### Approve an Import Staging Record

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/admin/imports/{{importId}}/approve`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200 or 207 if partial success):
   ```json
   {
     "message": "Import approved and processed successfully"
   }
   ```
   Or (if partial success):
   ```json
   {
     "message": "Import processed with some errors",
     "success_count": 1,
     "error_count": 1,
     "errors": [
       {
         "data": {
           "first_name": "Jane",
           "last_name": "Smith",
           "student_code": "S002"
         },
         "error": "Error message for S002"
       }
     ]
   }
   ```

#### Reject an Import Staging Record

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/admin/imports/{{importId}}/reject`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "message": "Import staging record rejected successfully"
   }
   ```

### 29. Attendance Queue Management

#### Create a new Attendance Queue Record

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/attendanceQueue`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "date": "2025-09-24",
       "payload": [
         {
           "student_code": "student_code_1",
           "status": "present"
         },
         {
           "student_code": "student_code_2",
           "status": "absent"
         }
       ]
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "queue_id",
     "school_id": "school_id",
     "teacher_code": "teacher_code",
     "date": "2025-09-24",
     "payload": [
       {
         "student_code": "student_code_1",
         "status": "present"
       },
       {
         "student_code": "student_code_2",
         "status": "absent"
       }
     ],
     "is_synced": 0,
     "sync_attempt_count": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Get All Attendance Queue Records

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/attendanceQueue?school_id={{schoolId}}&is_synced=false`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "queue_id",
       "school_id": "school_id",
       "teacher_code": "teacher_code",
       "date": "2025-09-24",
       "payload": [
         {
           "student_code": "student_code_1",
           "status": "present"
         },
         {
           "student_code": "student_code_2",
           "status": "absent"
         }
       ],
       "is_synced": 0,
       "sync_attempt_count": 0,
       "created_at": "2025-09-24T12:34:56.789Z",
       "updated_at": "2025-09-24T12:34:56.789Z"
     }
   ]
   ```

#### Get a Specific Attendance Queue Record by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/attendanceQueue/{{queueId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "queue_id",
     "school_id": "school_id",
     "teacher_code": "teacher_code",
     "date": "2025-09-24",
     "payload": [
       {
         "student_code": "student_code_1",
         "status": "present"
       },
       {
         "student_code": "student_code_2",
         "status": "absent"
       }
     ],
     "is_synced": 0,
     "sync_attempt_count": 0,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Update an Attendance Queue Record

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/attendanceQueue/{{queueId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "payload": [
         {
           "student_code": "student_code_1",
           "status": "present"
         }
       ],
       "is_synced": true,
       "sync_attempt_count": 1
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "queue_id",
     "school_id": "school_id",
     "teacher_code": "teacher_code",
     "date": "2025-09-24",
     "payload": [
       {
         "student_code": "student_code_1",
         "status": "present"
       }
     ],
     "is_synced": 1,
     "sync_attempt_count": 1,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Delete an Attendance Queue Record

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/attendanceQueue/{{queueId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

### 30. Audit Log Management

#### Get Audit Logs

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/audit?school_id={{schoolId}}&limit=10&actor={{userId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "audit_id",
       "school_id": "school_id",
       "user_id": "user_id",
       "action": "teacher_created",
       "entity_type": "teacher",
       "entity_id": "teacher_id",
       "timestamp": "2025-09-24T12:34:56.789Z",
       "details": {}
     }
   ]
   ```

### 31. Document Links Management

#### Create a new Document Link Record

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/documentLinks`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "document_id": "document_id",
       "entity_id": "entity_id",
       "entity_type": "class"
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "link_id",
     "document_id": "document_id",
     "entity_id": "entity_id",
     "entity_type": "class",
     "created_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Get All Document Link Records

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/documentLinks?document_id={{documentId}}&entity_id={{entityId}}&entity_type={{entityType}}&school_id={{schoolId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "link_id",
       "document_id": "document_id",
       "entity_id": "entity_id",
       "entity_type": "class",
       "created_at": "2025-09-24T12:34:56.789Z"
     }
   ]
   ```

#### Get a Specific Document Link Record by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/documentLinks/{{linkId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "link_id",
     "document_id": "document_id",
     "entity_id": "entity_id",
     "entity_type": "class",
     "created_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Delete a Document Link Record

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/documentLinks/{{linkId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):

### 32. Document Management

#### Create a new Document Record

1. Create a new request:
   - Method: `POST`
   - URL: `{{baseUrl}}/documents`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "school_id": "school_id",
       "file_path": "reports/school_a/Q3_export.csv",
       "file_name": "Q3_export.csv",
       "file_type": "text/csv",
       "is_downloaded": false,
       "is_deleted": false
     }
     ```

2. Send the request.

3. Expected response (status code: 201):
   ```json
   {
     "id": "document_id",
     "school_id": "school_id",
     "file_path": "reports/school_a/Q3_export.csv",
     "file_name": "Q3_export.csv",
     "file_type": "text/csv",
     "is_downloaded": false,
     "is_deleted": false,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Get All Document Records

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/documents?school_id={{schoolId}}&is_deleted=false`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   [
     {
       "id": "document_id",
       "school_id": "school_id",
       "file_path": "reports/school_a/Q3_export.csv",
       "file_name": "Q3_export.csv",
       "file_type": "text/csv",
       "is_downloaded": false,
       "is_deleted": false,
       "created_at": "2025-09-24T12:34:56.789Z",
       "updated_at": "2025-09-24T12:34:56.789Z"
     }
   ]
   ```

#### Get a Specific Document Record by ID

1. Create a new request:
   - Method: `GET`
   - URL: `{{baseUrl}}/documents/{{documentId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "document_id",
     "school_id": "school_id",
     "file_path": "reports/school_a/Q3_export.csv",
     "file_name": "Q3_export.csv",
     "file_type": "text/csv",
     "is_downloaded": false,
     "is_deleted": false,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Update a Document Record

1. Create a new request:
   - Method: `PUT`
   - URL: `{{baseUrl}}/documents/{{documentId}}`
   - Headers: `Content-Type: application/json`, `Authorization: Bearer {{authToken}}`
   - Body (raw JSON):
     ```json
     {
       "file_name": "Updated_Q3_export.csv",
       "is_downloaded": true
     }
     ```

2. Send the request.

3. Expected response (status code: 200):
   ```json
   {
     "id": "document_id",
     "school_id": "school_id",
     "file_path": "reports/school_a/Q3_export.csv",
     "file_name": "Updated_Q3_export.csv",
     "file_type": "text/csv",
     "is_downloaded": true,
     "is_deleted": false,
     "created_at": "2025-09-24T12:34:56.789Z",
     "updated_at": "2025-09-24T12:34:56.789Z"
   }
   ```

#### Delete a Document Record

1. Create a new request:
   - Method: `DELETE`
   - URL: `{{baseUrl}}/documents/{{documentId}}`
   - Headers: `Authorization: Bearer {{authToken}}`

2. Send the request.

3. Expected response (status code: 204):