# Architecture Diagram

## System Architecture

```
+---------------------+        +--------------------+        +-------------------+
|                     |        |                    |        |                   |
|  Frontend (React)   | <----> |  Backend (Express) | <----> | Database (SQLite) |
|                     |        |                    |        |                   |
+---------------------+        +--------------------+        +-------------------+
                                         ^
                                         |
                                         v
                                +-------------------+
                                |                   |
                                | Cloud Sync        |
                                | (Supabase)        |
                                |                   |
                                +-------------------+

```

## Module Interactions

```
+--------------------+       +---------------------+       +-------------------+
|                    |       |                     |       |                   |
| Routes             | ----> | Controllers         | ----> | Models            |
| (API Endpoints)    |       | (Business Logic)    |       | (Data Access)     |
|                    |       |                     |       |                   |
+--------------------+       +---------------------+       +-------------------+
                                     |   ^
                                     v   |
                              +----------------------+
                              |                      |
                              | Services             |
                              | (Complex Operations) |
                              |                      |
                              +----------------------+
```

## Database Schema

```
+---------------+       +---------------+       +---------------+
| School        |       | Class         |       | Teacher       |
|---------------|       |---------------|       |---------------|
| id            | <---- | school_id     |       | id            |
| name          |       | id            | <---- | class_id      |
| address       |       | name          |       | name          |
| plan_type     |       | grade         |       | email         |
| ...           |       | ...           |       | is_approved   |
+---------------+       +---------------+       | ...           |
      ^                        ^                +---------------+
      |                        |                        ^
      |                        |                        |
+---------------+       +---------------+       +---------------+
| Attendance    |       | Student       |       | AuditLog      |
|---------------|       |---------------|       |---------------|
| id            |       | id            | ----> | id            |
| student_id    | <---- | name          |       | user_id       |
| date          |       | student_code  |       | action        |
| status        |       | class_id      |       | timestamp     |
| ...           |       | ...           |       | details       |
+---------------+       +---------------+       +---------------+
```

## Authentication Flow

```
+--------------+      +------------------+      +---------------+
|              |      |                  |      |               |
|  Client      | ---> | Login Request    | ---> | Validate      |
|              |      | (email/password) |      | Credentials   |
+--------------+      +------------------+      +---------------+
                                                        |
+--------------+      +------------------+      +---------------+
|              |      |                  |      |               |
|  Client      | <--- | JWT Token        | <--- | Generate JWT  |
|              |      |                  |      | Token         |
+--------------+      +------------------+      +---------------+
     |
     v
+--------------+      +------------------+      +---------------+
|              |      |                  |      |               |
|  Protected   | ---> | Authorization    | ---> | Validate      |
|  Route       |      | Header           |      | JWT Token     |
|              |      | (Bearer Token)   |      |               |
+--------------+      +------------------+      +---------------+
                                                        |
                                                        v
                                               +---------------+
                                               |               |
                                               | Grant/Deny    |
                                               | Access        |
                                               |               |
                                               +---------------+
```

## Data Synchronization Flow

```
+---------------+      +-------------------+      +----------------+
|               |      |                   |      |                |
| Local Changes | ---> | Queue Manager     | ---> | Upload to      |
| (Offline)     |      | (Pending Changes) |      | Supabase       |
|               |      |                   |      | (When Online)  |
+---------------+      +-------------------+      +----------------+
                                                          |
                                                          v
+---------------+      +-------------------+      +----------------+
|               |      |                   |      |                |
| Update Local  | <--- | Process Server    | <--- | Receive        |
| Database      |      | Response          |      | Confirmation   |
|               |      |                   |      |                |
+---------------+      +-------------------+      +----------------+
```