# Testing Instructions for Backend Fixes

## Issue #1: Database Connection in Auth Routes
We've fixed the auth routes to correctly use the database connection. The issue was that the auth.js file was importing a non-existent `getDatabase` function when it should have been using `getDbConnection`.

## Issue #2: School Controller Error Handling
Added proper error handling in the schoolController to handle cases where request body might be undefined.

## Issue #3: Auth Routes Registration
Added auth routes to app.js so that they are properly registered with the Express app.

## How to Test These Fixes

### 1. Start the Backend Server
```
cd backend2
npm start
```

### 2. Test the Auth Routes
Using curl or Postman, try logging in:

```bash
curl -X POST http://localhost:5000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "teacher@school.edu", "password": "password123"}'
```

### 3. Test School Creation
```bash
curl -X POST http://localhost:5000/schools \
  -H "Content-Type: application/json" \
  -d '{"name": "Test School", "plan_code": "free"}'
```

### 4. Test with Frontend
1. Start the frontend:
```
cd frontend
npm run dev
```

2. Try logging in with the credentials:
   - Email: headteacher@school.edu
   - Password: any password (the system accepts any password for demo purposes)

### Debugging Tips
- Check the server logs for detailed error messages
- If you still encounter issues with auth routes, verify that:
  1. The teachers table contains the expected email addresses
  2. The JWT_SECRET environment variable is set correctly
- For school creation issues, verify that:
  1. The request includes the Content-Type header
  2. The request body is properly formatted JSON

## Additional Notes
If you're testing with a REST client like Postman, make sure to:
1. Set the Content-Type header to application/json
2. Send the request body as raw JSON
3. For authenticated routes, include the Authorization header with Bearer token

## Expected Results
- Auth login should return a JSON object with user details and a JWT token
- School creation should return a 201 status with the created school details
- Frontend login should redirect to the dashboard after successful authentication