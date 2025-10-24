# API Documentation

This document provides detailed information about the API endpoints available in the Attendance Management System backend.

## Base URL
```
http://localhost:5000
```

## Authentication

Most endpoints require authentication via a JWT token. Include the token in the Authorization header:

```
Authorization: Bearer <your_token>
```

To obtain a token, use the login endpoint.

## Endpoints

### Authentication

#### Login
```
POST /auth/login
```

Request body:
```json
{
  "email": "teacher@example.com",
  "password": "password123"
}
```

Response:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "name": "John Doe",
    "email": "teacher@example.com",
    "role": "teacher"
  }
}
```

### Health Check

#### Check API Health
```
GET /health
```

Response:
```json
{
  "status": "ok",
  "timestamp": "2023-10-01T12:00:00Z"
}
```

### School Management

#### Create School
```
POST /schools
```

Request body:
```json
{
  "name": "Example School",
  "address": "123 Education St",
  "phone": "123-456-7890",
  "email": "info@exampleschool.com"
}
```

Response:
```json
{
  "id": 1,
  "name": "Example School",
  "address": "123 Education St",
  "phone": "123-456-7890",
  "email": "info@exampleschool.com",
  "created_at": "2023-10-01T12:00:00Z"
}
```

#### Get All Schools
```
GET /schools
```

Response:
```json
[
  {
    "id": 1,
    "name": "Example School",
    "address": "123 Education St",
    "phone": "123-456-7890",
    "email": "info@exampleschool.com",
    "created_at": "2023-10-01T12:00:00Z"
  }
]
```

#### Get School by ID
```
GET /schools/:id
```

Response:
```json
{
  "id": 1,
  "name": "Example School",
  "address": "123 Education St",
  "phone": "123-456-7890",
  "email": "info@exampleschool.com",
  "created_at": "2023-10-01T12:00:00Z",
  "classes": [
    {
      "id": 1,
      "name": "Class 1A",
      "grade": "1"
    }
  ]
}
```

### Class Management

#### Create Class
```
POST /classes
```

Request body:
```json
{
  "name": "Class 1A",
  "grade": "1",
  "school_id": 1
}
```

Response:
```json
{
  "id": 1,
  "name": "Class 1A",
  "grade": "1",
  "school_id": 1,
  "created_at": "2023-10-01T12:00:00Z"
}
```

#### Get All Classes
```
GET /classes
```

Query parameters:
- `school_id` (optional): Filter by school

Response:
```json
[
  {
    "id": 1,
    "name": "Class 1A",
    "grade": "1",
    "school_id": 1,
    "created_at": "2023-10-01T12:00:00Z"
  }
]
```

#### Get Class by ID
```
GET /classes/:id
```

Response:
```json
{
  "id": 1,
  "name": "Class 1A",
  "grade": "1",
  "school_id": 1,
  "created_at": "2023-10-01T12:00:00Z",
  "students": [
    {
      "id": 1,
      "name": "Jane Smith",
      "student_code": "S12345"
    }
  ]
}
```

### Teacher Management

#### Register Teacher
```
POST /teachers
```

Request body:
```json
{
  "name": "John Doe",
  "email": "teacher@example.com",
  "password": "password123",
  "phone": "123-456-7890",
  "class_id": 1,
  "school_id": 1
}
```

Response:
```json
{
  "id": 1,
  "name": "John Doe",
  "email": "teacher@example.com",
  "phone": "123-456-7890",
  "class_id": 1,
  "school_id": 1,
  "is_approved": false,
  "created_at": "2023-10-01T12:00:00Z"
}
```

#### Get All Teachers
```
GET /teachers
```

Query parameters:
- `school_id` (optional): Filter by school

Response:
```json
[
  {
    "id": 1,
    "name": "John Doe",
    "email": "teacher@example.com",
    "phone": "123-456-7890",
    "class_id": 1,
    "school_id": 1,
    "is_approved": false,
    "created_at": "2023-10-01T12:00:00Z"
  }
]
```

#### Get Teacher by ID
```
GET /teachers/:id
```

Response:
```json
{
  "id": 1,
  "name": "John Doe",
  "email": "teacher@example.com",
  "phone": "123-456-7890",
  "class_id": 1,
  "school_id": 1,
  "is_approved": false,
  "created_at": "2023-10-01T12:00:00Z"
}
```

#### Approve Teacher
```
POST /teachers/:id/approve
```

Response:
```json
{
  "id": 1,
  "name": "John Doe",
  "email": "teacher@example.com",
  "is_approved": true,
  "updated_at": "2023-10-01T12:30:00Z"
}
```

### Student Management

#### Add Student
```
POST /students
```

Request body:
```json
{
  "name": "Jane Smith",
  "student_code": "S12345",
  "class_id": 1,
  "gender": "F",
  "date_of_birth": "2015-05-15"
}
```

Response:
```json
{
  "id": 1,
  "name": "Jane Smith",
  "student_code": "S12345",
  "class_id": 1,
  "gender": "F",
  "date_of_birth": "2015-05-15",
  "created_at": "2023-10-01T12:00:00Z"
}
```

#### Get All Students
```
GET /students
```

Query parameters:
- `class_id` (optional): Filter by class
- `school_id` (optional): Filter by school

Response:
```json
[
  {
    "id": 1,
    "name": "Jane Smith",
    "student_code": "S12345",
    "class_id": 1,
    "gender": "F",
    "date_of_birth": "2015-05-15",
    "created_at": "2023-10-01T12:00:00Z"
  }
]
```

#### Get Student by ID
```
GET /students/:id
```

Response:
```json
{
  "id": 1,
  "name": "Jane Smith",
  "student_code": "S12345",
  "class_id": 1,
  "gender": "F",
  "date_of_birth": "2015-05-15",
  "created_at": "2023-10-01T12:00:00Z",
  "attendance": [
    {
      "date": "2023-10-01",
      "status": "present"
    }
  ]
}
```

### Attendance Management

#### Mark Attendance for Single Student
```
POST /attendance/mark
```

Request body:
```json
{
  "student_id": 1,
  "date": "2023-10-01",
  "status": "present"
}
```

Response:
```json
{
  "id": 1,
  "student_id": 1,
  "date": "2023-10-01",
  "status": "present",
  "created_at": "2023-10-01T12:00:00Z"
}
```

#### Mark Attendance for Multiple Students
```
POST /attendance/mark/bulk
```

Request body:
```json
{
  "date": "2023-10-01",
  "class_id": 1,
  "records": [
    {
      "student_id": 1,
      "status": "present"
    },
    {
      "student_id": 2,
      "status": "absent"
    }
  ]
}
```

Response:
```json
{
  "success": true,
  "count": 2,
  "date": "2023-10-01"
}
```

#### Get Attendance Records
```
GET /attendance
```

Query parameters:
- `class_id` (optional): Filter by class
- `date` (optional): Filter by date
- `student_id` (optional): Filter by student

Response:
```json
[
  {
    "id": 1,
    "student_id": 1,
    "student_name": "Jane Smith",
    "date": "2023-10-01",
    "status": "present",
    "created_at": "2023-10-01T12:00:00Z"
  }
]
```

### Reports

#### Get Class Attendance Report
```
GET /reports/class/:id
```

Query parameters:
- `start_date` (optional): Start date for the report (YYYY-MM-DD)
- `end_date` (optional): End date for the report (YYYY-MM-DD)

Response:
```json
{
  "class_id": 1,
  "class_name": "Class 1A",
  "period": {
    "start": "2023-10-01",
    "end": "2023-10-31"
  },
  "total_students": 30,
  "attendance_summary": {
    "present": 85,
    "absent": 10,
    "late": 5
  },
  "daily_breakdown": [
    {
      "date": "2023-10-01",
      "present": 28,
      "absent": 1,
      "late": 1
    }
  ]
}
```

#### Get Student Attendance Report
```
GET /reports/student/:id
```

Query parameters:
- `start_date` (optional): Start date for the report (YYYY-MM-DD)
- `end_date` (optional): End date for the report (YYYY-MM-DD)

Response:
```json
{
  "student_id": 1,
  "student_name": "Jane Smith",
  "period": {
    "start": "2023-10-01",
    "end": "2023-10-31"
  },
  "attendance_summary": {
    "present": 20,
    "absent": 2,
    "late": 1
  },
  "daily_breakdown": [
    {
      "date": "2023-10-01",
      "status": "present"
    }
  ]
}
```

### Backup and Restore

#### Export Data to CSV
```
POST /backup/csv
```

Query parameters:
- `school_id` (required): School to export data for

Response:
- CSV file download

#### Import Data from CSV
```
POST /backup/restore
```

Request:
- Form data with CSV file

Response:
```json
{
  "success": true,
  "records_imported": 150
}
```

### Plan Management

#### Get School Plan
```
GET /admin/plan/:school_id
```

Response:
```json
{
  "school_id": 1,
  "plan_type": "standard",
  "start_date": "2023-01-01",
  "end_date": "2024-01-01",
  "features": {
    "max_students": 500,
    "csv_export": true,
    "api_access": false
  }
}
```

#### Update School Plan
```
PUT /admin/plan/:school_id
```

Request body:
```json
{
  "plan_type": "premium",
  "end_date": "2025-01-01",
  "features": {
    "max_students": 1000,
    "csv_export": true,
    "api_access": true
  }
}
```

Response:
```json
{
  "school_id": 1,
  "plan_type": "premium",
  "start_date": "2023-01-01",
  "end_date": "2025-01-01",
  "features": {
    "max_students": 1000,
    "csv_export": true,
    "api_access": true
  }
}
```

### Gamification

#### Get Teacher Leaderboard
```
GET /gamification/teacher-leaderboard
```

Query parameters:
- `school_id` (optional): Filter by school

Response:
```json
{
  "period": "October 2023",
  "teachers": [
    {
      "rank": 1,
      "teacher_id": 1,
      "name": "John Doe",
      "score": 95,
      "metrics": {
        "attendance_percentage": 98,
        "daily_updates": 30
      }
    }
  ]
}
```

#### Get Class Attendance Charts
```
GET /gamification/class/:id/charts
```

Query parameters:
- `period` (optional): "week", "month", or "year" (defaults to "month")

Response:
```json
{
  "class_id": 1,
  "class_name": "Class 1A",
  "period": "October 2023",
  "charts": {
    "attendance_trend": [
      {
        "date": "2023-10-01",
        "percentage": 95
      }
    ],
    "status_breakdown": {
      "present": 85,
      "absent": 10,
      "late": 5
    }
  }
}
```

## Error Handling

All endpoints return standard error responses:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input data",
    "details": ["Student code is required"]
  }
}
```

Common error codes:
- `VALIDATION_ERROR`: Invalid input data
- `NOT_FOUND`: Resource not found
- `UNAUTHORIZED`: Authentication required
- `FORBIDDEN`: Permission denied
- `SERVER_ERROR`: Internal server error

## Rate Limiting

API requests are limited to 100 requests per minute per API key. Exceeding this limit will result in a 429 Too Many Requests response.

## Versioning

The API is versioned through the URL. The current version is v1:

```
http://localhost:5000/v1/health
```

## Additional Resources

For more detailed information about using the API with Postman, refer to the [POSTMAN.md](POSTMAN.md) file.

For information about the implementation details, refer to the [IMPLEMENTATION_README.md](IMPLEMENTATION_README.md) file.