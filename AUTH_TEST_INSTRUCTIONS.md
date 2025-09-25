# Authentication System Fix - Testing Instructions

## Overview of Fixes

1. **Backend Auth Routes**:
   - Fixed the database connection in auth routes
   - Updated the login query to use `teacher_code` instead of non-existent `email` column
   - Properly registered auth routes in app.js

2. **Frontend Changes**:
   - Updated API endpoint URL to correct port (5000)
   - Fixed login form to use teacher code instead of email
   - Updated auth service to correctly map credentials to the backend API

## Testing Steps

### 1. Start the Backend Server

```bash
cd backend2
npm start
```

Watch the console for successful initialization:
```
Database initialized successfully
Attendance backend listening on port 5000
```

### 2. Start the Frontend Server

```bash
cd frontend
npm run dev
```

### 3. Test Login with Teacher Code

1. Open the frontend application in your browser
2. On the login screen, use these credentials:
   - **Teacher Code**: T001
   - **Password**: any password (the demo system accepts any password)
3. Click "Sign In"

Expected result: Successful login and redirection to the dashboard.

### 4. Test Login API Directly (Optional)

Using curl or Postman:

```bash
curl -X POST http://localhost:5000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"T001", "password":"password123"}'
```

Expected result:
```json
{
  "id": "teacher_id",
  "role": "teacher",
  "teacher_code": "T001",
  "school_id": "school_id",
  "token": "eyJhbGciOiJIUzI1..."
}
```

### 5. Test Headteacher Login

1. On the login screen, use these credentials:
   - **Teacher Code**: HT001
   - **Password**: any password
2. Click "Sign In"

Expected result: Successful login as a headteacher with appropriate permissions.

## Troubleshooting

If you encounter any issues:

1. **Backend Errors**:
   - Check the backend console for detailed error messages
   - Verify that the database is properly initialized with teachers table
   - Confirm that the teachers have the expected teacher_codes (T001, HT001)

2. **Frontend Errors**:
   - Check the browser console for any API errors
   - Verify that the frontend is connecting to the correct URL (http://localhost:5000)

## Notes for Further Development

1. **Authentication System**:
   - The current system uses teacher_code as the login identifier
   - For production, you would want to implement proper email/password storage with encryption
   - The JWT secret should be moved to environment variables

2. **Data Structure**:
   - The teachers table does not store personal information (email, full name)
   - For a production system, consider implementing a secure way to store and validate this information

3. **Frontend Integration**:
   - The frontend still uses "email" as the field name but now expects a teacher code
   - In a future update, field names should be made consistent for better clarity