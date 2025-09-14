# 🚀 Attendance System API - Postman Testing Guide

Complete step-by-step guide for testing the Attendance System API using Postman.

## 📋 Prerequisites

1. **Postman installed** (Download from https://www.postman.com/downloads/)
2. **Backend server running** on `http://localhost:3001`
3. **Postman collection** imported (optional, or follow manual steps below)

## 🔧 Setup Instructions

### Step 1: Import the Postman Collection (Recommended)

1. Open Postman
2. Click **"Import"** button (top left)
3. Select **"Upload Files"**
4. Choose `postman-collection.json` from the backend folder
5. Click **"Import"**

### Step 2: Manual Setup (Alternative)

If you prefer to create requests manually, follow the detailed steps below.

---

## 🔐 Authentication Workflow

### Test 1: Health Check (No Authentication Required)

**Purpose**: Verify the server is running and database is connected.

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/health`
   - Click **"Send"**

**Expected Response**:
```json
{
  "status": "healthy",
  "timestamp": "2025-09-14T03:40:00.274Z",
  "uptime": 123.45,
  "environment": "development",
  "version": "1.0.0",
  "memory": {
    "used": "8 MB",
    "total": "10 MB"
  }
}
```

### Test 2: Database Ready Check

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/ready`
   - Click **"Send"**

**Expected Response**:
```json
{
  "status": "ready",
  "timestamp": "2025-09-14T03:40:00.274Z",
  "services": {
    "api": "up",
    "database": {
      "local": "connected",
      "supabase": "connected"
    },
    "privacy": "up"
  }
}
```

---

## 🔑 Step 3: Login and Get Authentication Token

**Purpose**: Login as headteacher to get JWT token for protected endpoints.

### Login Request Setup:

1. **Create New Request**
   - Method: `POST`
   - URL: `http://localhost:3001/api/auth/login`

2. **Set Headers**
   - Go to **"Headers"** tab
   - Add: `Content-Type: application/json`

3. **Set Request Body**
   - Go to **"Body"** tab
   - Select **"raw"**
   - Select **"JSON"** from dropdown
   - Enter this JSON:

```json
{
  "email": "headteacher@school.edu",
  "password": "password123"
}
```

4. **Send Request**
   - Click **"Send"**

**Expected Response**:
```json
{
  "message": "Login successful",
  "user": {
    "id": "1",
    "email": "headteacher@school.edu",
    "name": "Dr. Sarah Johnson",
    "role": "headteacher",
    "school_id": "school_001",
    "avatar": "https://...",
    "employeeId": "HT001",
    "lastLogin": "2025-09-14T03:40:00.274Z"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": "24h",
  "timestamp": "2025-09-14T03:40:00.274Z"
}
```

### 🔥 IMPORTANT: Copy the Token!

**Copy the entire `token` value** from the response (the long string starting with `eyJ...`). You'll need this for all protected endpoints.

---

## 🛡️ Step 4: Using Authentication Token

### Method 1: Manual Token Setup (For Each Request)

For **EVERY protected endpoint**, you must add the Authorization header:

1. **Go to "Headers" tab**
2. **Add New Header**:
   - Key: `Authorization`
   - Value: `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` 
   
   ⚠️ **IMPORTANT**: Type `Bearer ` (with space) followed by your token

### Method 2: Collection-Level Authentication (Recommended)

If using the imported collection:

1. **Right-click on collection name**
2. **Select "Edit"**
3. **Go to "Authorization" tab**
4. **Type**: Select `Bearer Token`
5. **Token**: Paste your token (without "Bearer " prefix)
6. **Save**

This automatically adds the token to all requests in the collection.

---

## 👥 Step 5: Test Student Management Endpoints

### Test 5A: Get Student Statistics

**Purpose**: Check database state and verify token works.

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/students/stats`

2. **Add Authorization Header** (choose one method):
   - **Manual**: Headers tab → Add `Authorization: Bearer YOUR_TOKEN_HERE`
   - **Collection**: Already set if you configured collection auth

3. **Send Request**

**Expected Response**:
```json
{
  "overview": {
    "total_students": 0,
    "active_students": 0,
    "inactive_students": 0
  },
  "by_class": [],
  "timestamp": "2025-09-14T03:40:00.274Z"
}
```

### Test 5B: Create a New Student

**Purpose**: Test student creation (headteacher only).

1. **Create New Request**
   - Method: `POST`
   - URL: `http://localhost:3001/api/students`

2. **Set Headers**
   - `Content-Type: application/json`
   - `Authorization: Bearer YOUR_TOKEN_HERE`

3. **Set Request Body** (JSON):
```json
{
  "local_id": "STU001",
  "full_name": "John Doe",
  "class_name": "Form 1A",
  "status": "active"
}
```

4. **Send Request**

**Expected Response**:
```json
{
  "message": "Student created successfully",
  "student": {
    "id": 1,
    "local_id": "STU001",
    "full_name": "John Doe",
    "class_name": "Form 1A",
    "student_token": "a1b2c3d4...",
    "status": "active",
    "created_at": "2025-09-14T03:40:00.274Z"
  },
  "timestamp": "2025-09-14T03:40:00.274Z"
}
```

### Test 5C: Get All Students

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/students`
   - Add Authorization header

**Expected Response**:
```json
{
  "students": [
    {
      "id": 1,
      "local_id": "STU001",
      "full_name": "John Doe",
      "class_name": "Form 1A",
      "status": "active",
      "created_at": "2025-09-14T03:40:00.274Z",
      "isActive": true
    }
  ],
  "total": 1,
  "timestamp": "2025-09-14T03:40:00.274Z"
}
```

### Test 5D: Get Students by Class

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/students/class/Form 1A`
   - Add Authorization header

**Expected Response**:
```json
{
  "students": [
    {
      "id": 1,
      "local_id": "STU001",
      "full_name": "John Doe",
      "class_name": "Form 1A",
      "status": "active",
      "created_at": "2025-09-14T03:40:00.274Z",
      "isActive": true
    }
  ],
  "class_name": "Form 1A",
  "total": 1,
  "timestamp": "2025-09-14T03:40:00.274Z"
}
```

### Test 5E: Get Student by ID

**Purpose**: Retrieve specific student details by their database ID.

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/students/1`
   - Add Authorization header

**Expected Response**:
```json
{
  "student": {
    "id": 1,
    "local_id": "STU001",
    "full_name": "John Doe",
    "class_name": "Form 1A",
    "student_token": "a1b2c3d4...",
    "status": "active",
    "created_at": "2025-09-14T03:40:00.274Z",
    "updated_at": "2025-09-14T03:40:00.274Z",
    "isActive": true
  },
  "timestamp": "2025-09-14T03:40:00.274Z"
}
```

### Test 5F: Update Student Information

**Purpose**: Update student details (headteacher only).

1. **Create New Request**
   - Method: `PUT`
   - URL: `http://localhost:3001/api/students/1`

2. **Set Headers**
   - `Content-Type: application/json`
   - `Authorization: Bearer YOUR_TOKEN_HERE`

3. **Set Request Body** (JSON):
```json
{
  "full_name": "John Smith",
  "class_name": "Form 2A",
  "status": "active"
}
```

**Expected Response**:
```json
{
  "message": "Student updated successfully",
  "student": {
    "id": 1,
    "local_id": "STU001",
    "full_name": "John Smith",
    "class_name": "Form 2A",
    "student_token": "a1b2c3d4...",
    "status": "active",
    "created_at": "2025-09-14T03:40:00.274Z",
    "updated_at": "2025-09-14T03:41:15.123Z",
    "isActive": true
  },
  "timestamp": "2025-09-14T03:41:15.123Z"
}
```

### Test 5G: Delete Student

**Purpose**: Remove student from system (headteacher only).

⚠️ **Warning**: This permanently deletes the student record!

1. **Create New Request**
   - Method: `DELETE`
   - URL: `http://localhost:3001/api/students/1`
   - Add Authorization header

**Expected Response**:
```json
{
  "message": "Student deleted successfully",
  "deletedStudent": {
    "id": 1,
    "local_id": "STU001",
    "full_name": "John Smith"
  },
  "timestamp": "2025-09-14T03:42:00.456Z"
}
```

### Test 5H: Get Student Statistics (Updated)

**Purpose**: Get comprehensive database statistics.

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/students/stats`
   - Add Authorization header

**Expected Response** (after creating students):
```json
{
  "overview": {
    "total_students": 2,
    "active_students": 2,
    "inactive_students": 0
  },
  "by_class": [
    {
      "class_name": "Form 1A",
      "total": 1,
      "active": 1,
      "inactive": 0
    },
    {
      "class_name": "Form 2A", 
      "total": 1,
      "active": 1,
      "inactive": 0
    }
  ],
  "timestamp": "2025-09-14T03:40:00.274Z"
}
```

---

## 📊 Step 6: Test Attendance Management Endpoints

### Test 6A: Get Attendance Statistics

**Purpose**: Check attendance database state and verify token works.

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/attendance/stats`
   - Add Authorization header

**Expected Response** (empty database):
```json
{
  "date": "2025-09-14",
  "className": "All Classes",
  "overview": {
    "total_students": 1,
    "total_recorded": 0,
    "not_recorded": 1
  },
  "by_status": {
    "present": 0,
    "absent": 0,
    "late": 0,
    "excused": 0
  },
  "rates": {
    "attendance_rate": "0.00%",
    "absentee_rate": "0.00%"
  },
  "timestamp": "2025-09-14T04:45:00.274Z"
}
```

### Test 6B: Record Individual Attendance

**Purpose**: Test individual attendance recording.

1. **Create New Request**
   - Method: `POST`
   - URL: `http://localhost:3001/api/attendance`

2. **Set Headers**
   - `Content-Type: application/json`
   - `Authorization: Bearer YOUR_TOKEN_HERE`

3. **Set Request Body** (JSON):
```json
{
  "student_id": 1,
  "att_date": "2025-09-14",
  "status": "present",
  "period": "Morning",
  "notes": "On time"
}
```

**Expected Response**:
```json
{
  "message": "Attendance recorded successfully",
  "attendance": {
    "id": 1,
    "student": {
      "id": 1,
      "local_id": "STU001",
      "full_name": "John Doe",
      "class_name": "Form 1A"
    },
    "att_date": "2025-09-14",
    "period": "Morning",
    "status": "present",
    "reason_code": null,
    "notes": "On time",
    "marked_by": "headteacher@school.edu",
    "marked_at": "2025-09-14T04:45:00.274Z",
    "created_at": "2025-09-14T04:45:00.274Z"
  },
  "timestamp": "2025-09-14T04:45:00.274Z"
}
```

### Test 6C: Record Bulk Attendance

**Purpose**: Test bulk attendance recording for multiple students.

**Prerequisites**: Create multiple students first (STU001, STU002, STU003 in same class).

1. **Create New Request**
   - Method: `POST`
   - URL: `http://localhost:3001/api/attendance/bulk`

2. **Set Headers**
   - `Content-Type: application/json`
   - `Authorization: Bearer YOUR_TOKEN_HERE`

3. **Set Request Body** (JSON):
```json
{
  "att_date": "2025-09-14",
  "period": "Afternoon",
  "class_name": "Form 1A",
  "records": [
    {
      "student_id": 1,
      "status": "present"
    },
    {
      "student_id": 2,
      "status": "absent",
      "reason_code": "sick",
      "notes": "Parent called"
    }
  ]
}
```

### Test 6D: Get All Attendance Records

**Purpose**: List all attendance records with optional filters.

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/attendance`
   - Add Authorization header

**Optional Query Parameters**:
- `?date=2025-09-14` - Filter by specific date
- `?studentId=1` - Filter by student ID
- `?className=Form 1A` - Filter by class
- `?status=present` - Filter by status
- `?period=Morning` - Filter by period

### Test 6E: Get Student Attendance History

**Purpose**: Get all attendance records for a specific student.

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/attendance/student/1`
   - Add Authorization header

### Test 6F: Get Class Attendance

**Purpose**: Get attendance for all students in a specific class.

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/attendance/class/Form 1A`
   - Add Authorization header

### Test 6G: Get Daily Attendance Report

**Purpose**: Generate comprehensive daily attendance report.

1. **Create New Request**
   - Method: `GET`
   - URL: `http://localhost:3001/api/attendance/reports/daily`
   - Add Authorization header

---

## 🔧 Troubleshooting Common Issues

### Issue 1: "Access denied. Invalid token"

**Causes & Solutions**:

1. **Missing Authorization Header**
   - ✅ Add: `Authorization: Bearer YOUR_TOKEN`
   - ❌ Don't forget the `Bearer ` prefix with space

2. **Wrong Token Format**
   - ✅ Correct: `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
   - ❌ Wrong: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` (missing Bearer)

3. **Expired Token**
   - Solution: Login again to get fresh token

4. **Copy-Paste Error**
   - Solution: Carefully copy the entire token from login response

### Issue 2: "Access denied. Insufficient permissions"

**Cause**: Trying to access headteacher-only endpoint as teacher.

**Solution**: Login as headteacher:
```json
{
  "email": "headteacher@school.edu",
  "password": "password123"
}
```

### Issue 4: "User/Student not found" (404 Error)

**Cause**: Using invalid user or student ID in URL.

**Solutions**:
1. Check existing users/students: `GET /api/users` or `GET /api/students`
2. Use valid ID from the response
3. Create user/student first if none exist

### Test User Management (Headteacher Only)

Current users in the system:
- ID 2: teacher1@school.edu (Teacher One)
- ID 3: headteacher2@school.edu (Second Headteacher)
- ID 4: headteacher@school.edu (Head Teacher)

1. **Create Teacher Account**:
```http
POST /api/users
Authorization: Bearer <token>
Content-Type: application/json

{
  "email": "teacher2@school.edu",
  "full_name": "Teacher Two",
  "password": "TeacherPass123",
  "role": "teacher"
}

Response 201:
{
  "message": "User created successfully",
  "user": {
    "id": 5,
    "email": "teacher2@school.edu",
    "full_name": "Teacher Two",
    "role": "teacher",
    "is_active": true
  },
  "timestamp": "2025-09-14T12:34:56.789Z"
}
```

2. **List All Users**:
```http
GET /api/users
Authorization: Bearer <token>

Response 200:
{
  "users": [
    {
      "id": 2,
      "email": "teacher1@school.edu",
      "full_name": "Teacher One",
      "role": "teacher",
      "is_active": false,
      "created_at": "2025-09-14T06:24:43.000Z",
      "updated_at": "2025-09-14T06:41:50.000Z"
    },
    {
      "id": 3,
      "email": "headteacher2@school.edu",
      "full_name": "Second Headteacher",
      "role": "headteacher",
      "is_active": true,
      "created_at": "2025-09-14T06:31:35.000Z",
      "updated_at": "2025-09-14T06:31:35.000Z"
    },
    {
      "id": 4,
      "email": "headteacher@school.edu",
      "full_name": "Head Teacher",
      "role": "headteacher",
      "is_active": true,
      "created_at": "2025-09-14T06:54:44.000Z",
      "updated_at": "2025-09-14T06:54:44.000Z"
    }
  ],
  "count": 3,
  "timestamp": "2025-09-14T06:57:26.758Z"
}
```

3. **Update User**:
```http
PUT /api/users/{id}    # Replace {id} with actual user ID (2, 3, or 4)
Authorization: Bearer <token>
Content-Type: application/json

{
  "full_name": "Teacher One Updated",
  "role": "headteacher",
  "is_active": true
}

# Example: PUT /api/users/2

Response 200:
{
  "message": "User updated successfully",
  "user": {
    "id": 1,
    "email": "teacher1@school.edu",
    "full_name": "Teacher One Updated",
    "role": "headteacher",
    "is_active": true
  },
  "timestamp": "2025-09-14T12:40:00.000Z"
}

# Error Response (404 Not Found):
{
  "error": "User not found",
  "code": "USER_NOT_FOUND",
  "timestamp": "2025-09-14T12:40:00.000Z"
}

# Error Response (400 Bad Request - Last Headteacher):
{
  "error": "Cannot change role of the last active headteacher",
  "code": "LAST_HEADTEACHER_ROLE",
  "timestamp": "2025-09-14T12:40:00.000Z"
}
```

4. **Delete User**:
```http
DELETE /api/users/{id}    # Replace {id} with actual user ID (2, 3, or 4)
Authorization: Bearer <token>

# Example: DELETE /api/users/2
# Success Response (200 OK):
{
  "message": "User deleted successfully",
  "id": 1,
  "timestamp": "2025-09-14T12:45:00.000Z"
}

# Possible Error Responses:

# 1. Last Headteacher Protection (400 Bad Request):
{
  "error": "Cannot delete the last active headteacher",
  "code": "LAST_ACTIVE_HEADTEACHER",
  "timestamp": "2025-09-14T12:45:00.000Z"
}

# 2. User Protection Checks:
Currently, users can be deleted as long as they:
1. Are not the last active headteacher
2. Have been deactivated first (recommended)

# 3. User Not Found (404 Not Found):
{
  "error": "User not found",
  "code": "USER_NOT_FOUND",
  "timestamp": "2025-09-14T12:45:00.000Z"
}

# 4. Internal Server Error (500 Internal Server Error):
{
  "error": "Failed to delete user",
  "code": "DELETE_USER_ERROR",
  "timestamp": "2025-09-14T12:45:00.000Z"
}
```

Troubleshooting DELETE errors:

1. First, verify the user exists:
   ```http
   GET /api/users
   ```

2. Check if user has any associated records:
   ```http
   GET /api/users/<id>
   ```

3. If user has associated records, deactivate instead of delete:
   ```http
   PUT /api/users/<id>
   {
     "is_active": false
   }
   ```

4. For headteacher deletion:
   - Create another headteacher first
   - Then try deleting the original headteacher
   
5. If getting internal server error:
   - Check if ID is valid integer
   - Verify your authentication token is still valid
   - Try logging out and back in to get a fresh token
```

Important Testing Notes:
- All user management requires headteacher role
- Validate email format and password strength
- System Protections:
  1. Cannot delete the last active headteacher (must create another headteacher first)
  2. Cannot demote the last active headteacher to teacher
  3. Cannot deactivate the last active headteacher
- Email must be unique
- Check all error responses (400, 401, 403, 404, 409)

Testing the Headteacher Protection:
1. List users to check current headteachers:
   ```http
   GET /api/users
   ```
2. If only one headteacher exists, create a new headteacher first:
   ```http
   POST /api/users
   {
     "email": "headteacher2@school.edu",
     "full_name": "Second Headteacher",
     "password": "SecurePass123",
     "role": "headteacher"
   }
   ```
3. Then you can delete the original headteacher

### Issue 5: "Validation failed" (400 Error)

**Causes & Solutions**:

1. **Missing Required Fields**
   - ✅ Include: `local_id`, `full_name`, `class_name`, `status`
   - ❌ Don't leave required fields empty or null

2. **Invalid Status Value**
   - ✅ Use: `"active"` or `"inactive"`
   - ❌ Don't use: `"enabled"`, `"disabled"`, etc.

3. **Duplicate local_id**
   - Each student must have unique `local_id`
   - Solution: Use different identifier (STU001, STU002, etc.)

### Issue 6: "Insufficient permissions" for Student Operations

**Cause**: Teacher trying to create/update/delete students.

**Solution**: These operations require headteacher role:
- `POST /api/students` - Create student
- `PUT /api/students/:id` - Update student  
- `DELETE /api/students/:id` - Delete student

Login as headteacher:
```json
{
  "email": "headteacher@school.edu", 
  "password": "password123"
}
```

---

## 📝 Quick Reference: All Available Endpoints

### Public Endpoints (No Auth Required)
```
GET  /health          - Health check
GET  /ready           - Database status
GET  /info            - System info (dev only)
```

### Authentication Endpoints
```
POST /api/auth/login  - Login
POST /api/auth/logout - Logout (requires auth)
GET  /api/auth/me     - Get profile (requires auth)
```

### Student Management (Requires Auth)
```
GET    /api/students                    - List all students
POST   /api/students                    - Create student (headteacher only)
GET    /api/students/:id                - Get student by ID
PUT    /api/students/:id                - Update student (headteacher only) 
DELETE /api/students/:id                - Delete student (headteacher only)
GET    /api/students/class/:className   - Get students by class
GET    /api/students/stats              - Database statistics
```

### Attendance Management (Requires Auth)
```
GET    /api/attendance                  - List attendance records (with filters)
POST   /api/attendance                  - Record individual attendance
POST   /api/attendance/bulk             - Record bulk attendance for class
GET    /api/attendance/:id              - Get attendance record by ID
GET    /api/attendance/stats            - Attendance statistics
GET    /api/attendance/student/:id      - Get student's attendance history
GET    /api/attendance/class/:className - Get class attendance
GET    /api/attendance/date/:date       - Get attendance by date
GET    /api/attendance/reports/daily    - Daily attendance report
GET    /api/attendance/reports/weekly   - Weekly attendance summary
```

---

## 🎯 Testing Checklist

### Basic Functionality
- [ ] ✅ Health check works (`GET /health`)
- [ ] ✅ Database ready check works (`GET /ready`)
- [ ] ✅ Login successful, token received (`POST /api/auth/login`)
- [ ] ✅ Token copied correctly
- [ ] ✅ Authorization header added to protected requests

### Authentication Endpoints
- [ ] ✅ Login with headteacher credentials works
- [ ] ⬜ Login with teacher credentials works
- [ ] ⬜ Get user profile works (`GET /api/auth/me`)
- [ ] ⬜ Logout works (`POST /api/auth/logout`)

### Student Management - Read Operations
- [ ] ✅ Student stats endpoint works (`GET /api/students/stats`)
- [ ] ✅ Student listing works (`GET /api/students`)
- [ ] ⬜ Get student by ID works (`GET /api/students/:id`)
- [ ] ⬜ Class filtering works (`GET /api/students/class/:className`)

### Student Management - Write Operations (Headteacher Only)
- [ ] ✅ Student creation works (`POST /api/students`)
- [ ] ⬜ Student update works (`PUT /api/students/:id`)
- [ ] ⬜ Student deletion works (`DELETE /api/students/:id`)

### Attendance Management - Read Operations
- [ ] ⬜ Attendance stats endpoint works (`GET /api/attendance/stats`)
- [ ] ⬜ Attendance listing works (`GET /api/attendance`)
- [ ] ⬜ Get attendance by ID works (`GET /api/attendance/:id`)
- [ ] ⬜ Student attendance history works (`GET /api/attendance/student/:id`)
- [ ] ⬜ Class attendance works (`GET /api/attendance/class/:className`)
- [ ] ⬜ Date-based attendance works (`GET /api/attendance/date/:date`)

### Attendance Management - Write Operations
- [ ] ⬜ Individual attendance recording works (`POST /api/attendance`)
- [ ] ⬜ Bulk attendance recording works (`POST /api/attendance/bulk`)

### Attendance Reports
- [ ] ⬜ Daily attendance report works (`GET /api/attendance/reports/daily`)
- [ ] ⬜ Weekly attendance report works (`GET /api/attendance/reports/weekly`)

### Error Handling Tests
- [ ] ⬜ Invalid token returns 401
- [ ] ⬜ Teacher accessing headteacher endpoint returns 403
- [ ] ⬜ Nonexistent student ID returns 404
- [ ] ⬜ Invalid JSON format returns 400
- [ ] ⬜ Missing required fields returns 400
- [ ] ⬜ Duplicate attendance recording returns 409

---

## 🔄 Environment Variables for Testing

```env
# Test Users Available:
email: headteacher@school.edu | password: password123 (role: headteacher)
email: teacher@school.edu     | password: password123 (role: teacher)

# Base URL:
http://localhost:3001
```

---

## 💡 Pro Tips

1. **Use Collection Variables**: Set `{{base_url}}` and `{{jwt_token}}` in collection variables
2. **Test Scripts**: Add scripts to automatically extract tokens from login responses
3. **Save Requests**: Organize requests in folders for different features
4. **Environment Files**: Create separate environments for dev/staging/production

Happy testing! 🚀