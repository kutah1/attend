# User Management API Testing Guide

This guide covers testing the user management endpoints in Postman.

## Prerequisites
1. Backend server running (`npm run dev`)
2. Logged in as headteacher (you need the JWT token)

## Test Sequence

### 1. Create Teacher (POST /api/users)

```http
POST http://localhost:3001/api/users
Headers:
  Authorization: Bearer <your_jwt_token>
  Content-Type: application/json

Body:
{
  "email": "teacher1@school.edu",
  "full_name": "Teacher One",
  "password": "Password123",
  "role": "teacher"
}

Expected Response (201):
{
  "message": "User created",
  "user": {
    "id": <user_id>,
    "email": "teacher1@school.edu",
    "full_name": "Teacher One",
    "role": "teacher"
  }
}
```

### 2. List Users (GET /api/users)

```http
GET http://localhost:3001/api/users
Headers:
  Authorization: Bearer <your_jwt_token>

Expected Response (200):
{
  "users": [
    {
      "id": <user_id>,
      "email": "teacher1@school.edu",
      "full_name": "Teacher One",
      "role": "teacher",
      "is_active": true
    }
  ]
}
```

### 3. Get User by ID (GET /api/users/:id)

```http
GET http://localhost:3001/api/users/<user_id>
Headers:
  Authorization: Bearer <your_jwt_token>

Expected Response (200):
{
  "user": {
    "id": <user_id>,
    "email": "teacher1@school.edu",
    "full_name": "Teacher One",
    "role": "teacher",
    "is_active": true
  }
}
```

### 4. Update User (PUT /api/users/:id)

```http
PUT http://localhost:3001/api/users/<user_id>
Headers:
  Authorization: Bearer <your_jwt_token>
  Content-Type: application/json

Body:
{
  "full_name": "Teacher One Updated",
  "role": "headteacher"
}

Expected Response (200):
{
  "message": "User updated",
  "user": {
    "id": <user_id>,
    "email": "teacher1@school.edu",
    "full_name": "Teacher One Updated",
    "role": "headteacher",
    "is_active": true
  }
}
```

### 5. Delete User (DELETE /api/users/:id)

```http
DELETE http://localhost:3001/api/users/<user_id>
Headers:
  Authorization: Bearer <your_jwt_token>

Expected Response (200):
{
  "message": "User deleted"
}
```

## Error Cases to Test

1. Create User - Duplicate Email:
```http
POST /api/users
{
  "email": "teacher1@school.edu",  // Already exists
  "full_name": "Another Teacher",
  "password": "Password123"
}
Expected: 409 Conflict
```

2. Create User - Invalid Role:
```http
POST /api/users
{
  "email": "teacher2@school.edu",
  "full_name": "Teacher Two",
  "password": "Password123",
  "role": "invalid"  // Invalid role
}
Expected: 400 Bad Request
```

3. Update User - Non-existent ID:
```http
PUT /api/users/999999
{
  "full_name": "Updated Name"
}
Expected: 404 Not Found
```

4. Access Without Authorization:
```http
GET /api/users
// No Authorization header
Expected: 401 Unauthorized
```

5. Access with Non-Headteacher Role:
```http
GET /api/users
// Use teacher JWT token
Expected: 403 Forbidden
```

## Tips
- Save the JWT token in Postman environment variables
- Save created user IDs for subsequent requests
- Test both valid and error cases
- Verify response status codes and body structure