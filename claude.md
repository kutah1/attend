# Backend Restructuring Plan

## Overview
Based on the GEMINI.md specifications, we need to restructure the backend2 folder to support a robust SQLite local schema with document/CSV/PDF support, synchronized with a Cloud (PostgreSQL/Supabase) backend. This document outlines the restructuring plan.

## 1. Core Directory Structure Changes

```
backend2/
├── src/                      # Main source code directory
│   ├── db/                  # Database management
│   │   ├── sqlite/          # Local SQLite implementation
│   │   └── cloud/          # Cloud (Supabase) implementation
│   ├── models/             # Data models (shared between SQLite and Cloud)
│   ├── services/           # Business logic services
│   ├── controllers/        # Route controllers
│   ├── routes/            # API route definitions
│   ├── middleware/        # Custom middleware
│   └── utils/             # Utility functions
└── migrations/            # Database migrations for both SQLite and Supabase
```

## 2. Database Layer Restructuring

### 2.1 Local SQLite Implementation
Create new files under `src/db/sqlite/`:

- `schema.js` - SQLite schema definitions
- `connection.js` - SQLite connection management
- `migrations.js` - Local migration runner
- `queries/` - Directory for SQLite-specific queries
  - `attendance.js`
  - `documents.js`
  - `schools.js`
  - `students.js`
  - `teachers.js`
  - `import_staging.js`

### 2.2 Cloud Implementation
Create new files under `src/db/cloud/`:

- `supabase.js` - Supabase client configuration
- `queries/` - Directory for Supabase-specific queries
  - `attendance.js`
  - `documents.js`
  - `schools.js`
  - `students.js`
  - `teachers.js`

## 3. Model Layer Changes

### 3.1 New Models to Create
Create these models in `src/models/`:

```javascript
// School.js
class School {
  // Core fields from GEMINI.md schema
  id;
  slug;
  name;
  planCode;
  isDeleted;
  createdAt;
  updatedAt;
}

// Class.js
class Class {
  id;
  schoolId;
  name;
  isDeleted;
  createdAt;
  updatedAt;
}

// TeacherLocal.js
class TeacherLocal {
  id;
  teacherCode;
  schoolId;
  firstName;
  lastName;
  role;
  approved;
  isDeleted;
  createdAt;
  updatedAt;
}

// StudentLocal.js
class StudentLocal {
  id;
  studentCode;
  schoolId;
  classId;
  firstName;
  lastName;
  status;
  isDeleted;
  enrolledAt;
  createdAt;
  updatedAt;
}

// Document.js
class Document {
  id;
  schoolId;
  filePath;
  fileName;
  fileType;
  isDownloaded;
  isDeleted;
  createdAt;
  updatedAt;
}

// DocumentLink.js
class DocumentLink {
  id;
  documentId;
  entityId;
  entityType;
  createdAt;
}

// ImportStaging.js
class ImportStaging {
  id;
  schoolId;
  uploadTimestamp;
  dataType;
  rawDataJson;
  status;
  errorDetails;
  createdBy;
}
```

## 4. Services Layer Restructuring

### 4.1 New Services to Create
Create these services in `src/services/`:

```
services/
├── SyncService.js          # Handles data synchronization
├── DocumentService.js      # Manages document operations
├── ImportService.js        # Handles CSV imports
├── ExportService.js        # Handles CSV exports
└── QueueService.js         # Manages attendance queue
```

### 4.2 Update Existing Services
Modify these existing services:

- `AttendanceService.js` - Add support for bulk operations
- `StudentService.js` - Add PII handling and import staging
- `TeacherService.js` - Add PII handling

## 5. Migration System

### 5.1 SQLite Migrations
Create in `migrations/sqlite/`:

```sql
-- 001_initial_schema.sql
-- Create tables as per GEMINI.md SQLite schema
```

### 5.2 Supabase Migrations
Create in `migrations/supabase/`:

```sql
-- 001_initial_schema.sql
-- Create tables as per GEMINI.md PostgreSQL schema
```

## 6. Implementation Phases

### Phase 1: Database Foundation
1. Implement SQLite schema
2. Set up Supabase connection
3. Create migration runners

### Phase 2: Core Models and Services
1. Implement new models
2. Update existing services
3. Add PII handling logic

### Phase 3: Document Management
1. Implement document storage
2. Add CSV import/export
3. Create document linking system

### Phase 4: Sync System
1. Implement queue system
2. Add conflict resolution
3. Set up sync triggers

### Phase 5: Testing and Validation
1. Unit tests for new components
2. Integration tests for sync system
3. Performance testing for bulk operations

## 7. API Updates

### 7.1 New Endpoints to Add
```
POST   /api/v1/documents/upload
GET    /api/v1/documents/:id
POST   /api/v1/import/students
GET    /api/v1/export/attendance
POST   /api/v1/attendance/bulk
```

### 7.2 Modified Endpoints
- Update student endpoints to handle PII
- Add bulk attendance marking
- Add document management endpoints

## 8. Security Considerations

1. PII Data Handling
   - Implement encryption for local storage
   - Add secure deletion methods
   - Create PII access audit logs

2. Document Security
   - Implement file access controls
   - Add document encryption
   - Create download tracking

3. Sync Security
   - Add data validation
   - Implement conflict detection
   - Create sync audit logs

## 9. Testing Plan

1. Unit Tests
   - New model validations
   - Service method testing
   - Utility function coverage

2. Integration Tests
   - Sync system end-to-end
   - Import/Export flows
   - Document management

3. Security Tests
   - PII handling
   - Access controls
   - Encryption validation

## Next Steps

1. Review and approve restructuring plan
2. Create detailed technical specifications
3. Set up development environment
4. Begin Phase 1 implementation
5. Schedule regular progress reviews

## Monitoring and Maintenance

1. Add logging for:
   - Sync operations
   - Document operations
   - Import/Export activities
   - PII access

2. Create monitoring dashboards for:
   - Sync status
   - Storage usage
   - Import/Export queues
   - Error rates

This plan provides a comprehensive approach to restructuring the backend to match the GEMINI.md specifications while maintaining security, scalability, and maintainability.