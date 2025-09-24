# Attendance Management System Implementation Guide

This document provides detailed information about the implementation of the Attendance Management System backend.

## Table of Contents
- [Setup and Installation](#setup-and-installation)
- [Running the Application](#running-the-application)
- [Testing](#testing)
- [API Endpoints](#api-endpoints)
- [Troubleshooting](#troubleshooting)

## Setup and Installation

### Prerequisites
- Node.js (v14 or higher)
- npm (v6 or higher)

### Installation Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/attendance.git
   cd attendance/backend2
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env` file in the root directory with the following variables:
   ```
   PORT=5000
   JWT_SECRET=your_secret_key
   SUPABASE_URL=your_supabase_url
   SUPABASE_KEY=your_supabase_key
   DEVICE_SALT=some_random_salt_value
   ```

## Running the Application

### Development Mode
To run the application in development mode with automatic reload:
```bash
npm run dev
```

### Production Mode
To run the application in production mode:
```bash
npm start
```

## Testing

### Running Tests
To run the test suite:
```bash
npm test
```

### Understanding the Test Structure
Tests are organized by endpoint categories in the `tests/routes` directory:
- `health.test.js` - Tests the health endpoint
- `schools.test.js` - Tests school-related endpoints
- `classes.test.js` - Tests class-related endpoints
- `teachers.test.js` - Tests teacher-related endpoints
- `students.test.js` - Tests student-related endpoints

### Test Coverage
To generate a test coverage report:
```bash
npm test -- --coverage
```

## API Endpoints

### Health Check
- `GET /health` - Check if the API is running

### School Management
- `POST /schools` - Create a new school
- `GET /schools` - List all schools
- `GET /schools/:id` - Get a specific school by ID

### Class Management
- `POST /classes` - Create a new class
- `GET /classes` - List all classes (can filter by school_id)
- `GET /classes/:id` - Get a specific class by ID

### Teacher Management
- `POST /teachers` - Register a new teacher (unapproved by default)
- `GET /teachers` - List all teachers (can filter by school_id)
- `GET /teachers/:id` - Get a specific teacher by ID
- `POST /teachers/:id/approve` - Approve a teacher

### Student Management
- `POST /students` - Add a new student
- `GET /students` - List all students (can filter by school_id and class_id)
- `GET /students/:id` - Get a specific student by ID

### Attendance Management
- `POST /attendance/mark` - Mark attendance for a single student
- `POST /attendance/mark/bulk` - Mark attendance for multiple students
- `GET /attendance` - Get attendance records (filters: class_id, date, student_code)

### Reports
- `GET /reports/class/:id` - Get attendance report for a class
- `GET /reports/student/:id` - Get attendance report for a student

### Backup and Restore
- `POST /backup/csv` - Export attendance data as CSV
- `POST /backup/restore` - Import attendance data from CSV

### Plan Management
- `GET /admin/plan/:school_id` - Get a school's plan information
- `PUT /admin/plan/:school_id` - Update a school's plan

### Gamification
- `GET /gamification/teacher-leaderboard` - Get teacher leaderboard
- `GET /gamification/teacher-leaderboard?school_id=123` - Get teacher leaderboard for a school
- `GET /gamification/class/:id/charts` - Get charts for a class
- `GET /gamification/class/:id/charts?period=month` - Get charts for a class with period filter

## Troubleshooting

### Common Issues

#### Database Connection Issues
If you encounter database connection issues:
1. Check if the SQLite database file exists at the root of the project.
2. Ensure you have proper read/write permissions to the directory.

#### Authentication Issues
If you have authentication issues:
1. Ensure your JWT_SECRET in the .env file is set correctly.
2. Check that your token is being sent in the Authorization header.

#### Import/Export Issues
For CSV import/export issues:
1. Ensure your CSV format matches the expected format (see documentation).
2. Check file permissions for write access when exporting.

### Debugging

To enable more detailed logging, you can set the NODE_ENV environment variable:
```bash
NODE_ENV=development npm run dev
```

## Project Structure

```
attendance-backend/
│── package.json      # Project configuration
│── server.js         # Express app entry point
│── app.js            # Express app configuration
│── .env              # Environment variables
│── attendance.db     # SQLite database file
│
├── config/           # Configuration files
│   └── db.js         # Database configuration
│
├── models/           # Data models
│   ├── School.js
│   ├── Class.js
│   ├── Teacher.js
│   ├── Student.js
│   ├── Attendance.js
│   └── AuditLog.js
│
├── routes/           # API routes
│   ├── health.js
│   ├── schools.js
│   ├── classes.js
│   ├── teachers.js
│   ├── students.js
│   ├── attendance.js
│   ├── reports.js
│   ├── backup.js
│   ├── admin.js
│   └── gamification.js
│
├── controllers/      # Request handlers
│   ├── schoolController.js
│   ├── classController.js
│   ├── teacherController.js
│   ├── studentController.js
│   ├── attendanceController.js
│   ├── reportController.js
│   ├── adminController.js
│   └── gamificationController.js
│
├── services/         # Business logic
│   ├── ReportService.js
│   ├── PlanService.js
│   └── GamificationService.js
│
└── tests/           # Test files
    └── routes/
        ├── health.test.js
        ├── schools.test.js
        ├── classes.test.js
        ├── teachers.test.js
        └── students.test.js
```

## Additional Resources

For more detailed information about using the API with Postman, refer to the [POSTMAN.md](POSTMAN.md) file.

For information about the original project requirements and specifications, refer to the [README.md](README.md) file.