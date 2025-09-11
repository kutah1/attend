# Attendance Backend - Privacy-First School Attendance System

A privacy-preserving, multi-tenant school attendance backend that keeps PII local while syncing anonymized data to the cloud.

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env

# Edit .env with your Supabase credentials
# Initialize local database and encryption
npm run cli init

# Start development server
npm run dev

# Import student roster
npm run cli import-roster path/to/roster.csv

# Check system status
npm run cli status
```

## 📋 Table of Contents

- [Architecture Overview](#architecture-overview)
- [Installation](#installation)
- [Configuration](#configuration)
- [CLI Usage](#cli-usage)
- [API Documentation](#api-documentation)
- [Database Schema](#database-schema)
- [Privacy & Security](#privacy--security)
- [Testing](#testing)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)

## 🏗️ Architecture Overview

### Privacy-First Design

- **Local PII Storage**: Student names and IDs stay on school premises in SQLite
- **Cloud Anonymization**: Only SHA-256 tokens and attendance data reach the cloud
- **Multi-Tenant Security**: Row Level Security (RLS) enforces per-school isolation
- **Trial/Paid Logic**: Built-in subscription management with automatic access control

### System Components

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Local School  │    │   Backend API   │    │   Supabase     │
│                 │    │                 │    │                │
│  • SQLite DB    │◄──►│  • REST API     │◄──►│  • PostgreSQL   │
│  • PII Data     │    │  • Sync Service │    │  • RLS Policies │
│  • CSV Import   │    │  • Auth Service │    │  • JWT Auth     │
│  • Token Gen    │    │  • CLI Tools    │    │  • Usage Stats  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Key Features

- ✅ **Offline-First**: Works without internet, syncs when available
- ✅ **Zero PII in Cloud**: Cryptographic tokenization ensures privacy
- ✅ **Multi-Tenant**: Secure isolation between schools
- ✅ **Trial Management**: Automatic trial expiry and payment enforcement
- ✅ **Robust Sync**: Retry logic, conflict resolution, outbox pattern
- ✅ **Admin Dashboard**: Internal tools for school management

## 🛠️ Installation

### Prerequisites

- Node.js 16+ 
- NPM or Yarn
- Supabase account and project

### Setup Steps

1. **Clone and install**:
   ```bash
   git clone <repository-url>
   cd attendance-backend
   npm install
   ```

2. **Configure environment**:
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your values:
   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
   JWT_SECRET=your_jwt_secret
   ```

3. **Set up Supabase database**:
   ```bash
   # Run the migration in your Supabase SQL editor
   cat migrations/001_initial_schema.sql
   ```

4. **Initialize local system**:
   ```bash
   npm run cli init
   ```

5. **Start development server**:
   ```bash
   npm run dev
   # Server runs on http://localhost:3001
   ```

## ⚙️ Configuration

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `SUPABASE_URL` | ✅ | Your Supabase project URL |
| `SUPABASE_ANON_KEY` | ✅ | Public anon key for user operations |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Service role key for admin operations |
| `JWT_SECRET` | ✅ | Secret for JWT token signing |
| `LOCAL_DB_PATH` | ❌ | SQLite database path (default: ./data/local.db) |
| `SALT_FILE_PATH` | ❌ | Salt file path (default: ./data/salt.txt) |
| `SYNC_BATCH_SIZE` | ❌ | Records per sync batch (default: 500) |
| `MAX_RETRY_ATTEMPTS` | ❌ | Max sync retry attempts (default: 5) |

### Security Configuration

- **Salt Generation**: 256-bit random salt per school installation
- **Token Algorithm**: HMAC-SHA256 for deterministic anonymization
- **File Permissions**: Salt file locked to 0600 (owner read/write only)
- **Rate Limiting**: Configurable per-endpoint rate limits
- **CORS**: Development vs production origin controls

## 🖥️ CLI Usage

The CLI provides tools for roster management, sync operations, and system administration.

### Initialize System

```bash
# Create database tables and generate encryption salt
npm run cli init

# Force re-initialization (DANGER: deletes existing data)
npm run cli init --force
```

### Import Student Roster

```bash
# Preview import (dry run)
npm run cli import-roster roster.csv --dry-run

# Import roster
npm run cli import-roster roster.csv

# Replace existing records with changes
npm run cli import-roster roster.csv --replace
```

**CSV Format:**
```csv
local_id,full_name,class_name,status,effective_from,effective_to
S001,John Doe,Grade 5A,active,2024-01-01,
S002,Jane Smith,Grade 5B,active,2024-01-01,2024-06-30
```

**Required columns**: `local_id`, `full_name`, `class_name`
**Optional columns**: `status` (active/inactive), `effective_from`, `effective_to`

### Sync Operations

```bash
# Sync all data to cloud
npm run cli sync

# Sync only students
npm run cli sync --students-only

# Force sync (ignore recent sync check)
npm run cli sync --force
```

### System Status

```bash
# Check database and sync status
npm run cli status

# Shows:
# - Database health
# - Record counts
# - Pending sync items
# - Last sync timestamp
```

## 📡 API Documentation

### Authentication

Most endpoints require a Bearer token:

```bash
Authorization: Bearer <supabase_jwt_token>
```

### Admin Endpoints (`/api/admin`)

**Note**: Admin endpoints use service role authentication and bypass RLS.

#### List Schools
```
GET /api/admin/schools
```
Returns all schools with usage statistics.

#### Get School Details
```
GET /api/admin/schools/:schoolId
```
Returns specific school with detailed usage data.

#### Create School
```
POST /api/admin/schools
Content-Type: application/json

{
  "name": "Test Primary School",
  "region": "Greater Accra",
  "isPaid": false,
  "trialDays": 14
}
```

#### Update School Status
```
PUT /api/admin/schools/:schoolId
Content-Type: application/json

{
  "isPaid": true,
  "statusReason": "Payment confirmed"
}
```

#### Extend Trial
```
POST /api/admin/schools/:schoolId/extend-trial
Content-Type: application/json

{
  "days": 30
}
```

#### Create Admin User
```
POST /api/admin/schools/:schoolId/admin
Content-Type: application/json

{
  "email": "admin@school.edu",
  "password": "SecurePassword123",
  "fullName": "School Administrator"
}
```

### School Endpoints (`/api/school`)

**Note**: Requires user authentication. RLS automatically filters by school_id.

#### Sync Data
```
POST /api/school/sync
Authorization: Bearer <token>
Content-Type: application/json

{
  "types": ["student", "attendance"],
  "force": false
}
```

#### Get Sync Status
```
GET /api/school/sync/status
Authorization: Bearer <token>
```

#### Mark Attendance
```
POST /api/school/attendance
Authorization: Bearer <token>
Content-Type: application/json

{
  "records": [
    {
      "studentToken": "abc123...",
      "attDate": "2024-01-15",
      "period": "Period 1",
      "status": "present",
      "reasonCode": null
    }
  ]
}
```

#### Get Students by Class
```
GET /api/school/students/by-class/:classToken
Authorization: Bearer <token>
```

#### Get All Classes
```
GET /api/school/classes
Authorization: Bearer <token>
```

### Health Check
```
GET /health
```
Returns server health status (no auth required).

## 🗄️ Database Schema

### Local SQLite Schema

```sql
-- PII data stored locally
CREATE TABLE students_local (
    student_token TEXT PRIMARY KEY,
    local_id TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    class_token TEXT,
    status TEXT CHECK (status IN ('active','inactive')),
    effective_from DATE NOT NULL,
    effective_to DATE,
    attributes_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Sync queue for cloud updates
CREATE TABLE outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT CHECK (type IN ('student','attendance','class')),
    operation TEXT CHECK (operation IN ('insert','update','delete')),
    payload TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    attempts INTEGER DEFAULT 0,
    last_error TEXT,
    synced_at DATETIME
);
```

### Cloud Supabase Schema

```sql
-- Anonymized student data
CREATE TABLE students_cloud (
    school_id uuid NOT NULL,
    student_token text NOT NULL,
    class_token text,
    status text CHECK (status IN ('active','inactive')),
    effective_from date NOT NULL,
    effective_to date,
    updated_at timestamp with time zone DEFAULT now(),
    PRIMARY KEY (school_id, student_token)
);

-- Anonymized attendance records
CREATE TABLE attendance_cloud (
    id bigint PRIMARY KEY DEFAULT nextval('attendance_cloud_id_seq'),
    school_id uuid NOT NULL,
    student_token text NOT NULL,
    att_date date NOT NULL,
    period text,
    status text CHECK (status IN ('present','absent','late')),
    reason_code text,
    created_at timestamp with time zone DEFAULT now()
);
```

### Row Level Security (RLS)

All cloud tables enforce RLS policies:

```sql
-- Example: Students can only see their school's data
CREATE POLICY "students_select_own_school" ON students_cloud
    FOR SELECT USING (school_id = current_school_id() AND school_has_access(school_id));
```

## 🔒 Privacy & Security

### Privacy Guarantees

1. **No PII in Cloud**: Student names and local IDs never leave the school premises
2. **Deterministic Tokens**: Same student always gets same token (for consistency)
3. **Cryptographic Security**: HMAC-SHA256 with per-school salt
4. **Local Control**: Schools can rotate salts (invalidates existing cloud data)

### Security Features

1. **Multi-Tenant Isolation**: RLS ensures schools can't see each other's data
2. **JWT Authentication**: Standard bearer token authentication
3. **Rate Limiting**: Prevents abuse and DoS attacks
4. **Input Validation**: Comprehensive request validation
5. **SQL Injection Protection**: Parameterized queries throughout
6. **CORS Controls**: Environment-specific origin restrictions

### Data Flow Security

```
Local School                    Cloud
┌─────────────────┐            ┌─────────────────┐
│ John Doe        │   Token    │ abc123def456... │
│ Student ID: 001 │ ─────────► │ (Anonymized)    │
│ Grade 5A        │  Generate  │ class_xyz789... │
└─────────────────┘            └─────────────────┘
```

## 🧪 Testing

### Run Tests

```bash
# Run all tests
npm test

# Run with coverage
npm run test

# Watch mode for development
npm run test:watch

# Run specific test file
npm test -- --testNamePattern="CryptoHelpers"
```

### Test Coverage

The test suite covers:

- ✅ **Cryptographic Functions**: Token determinism, salt management
- ✅ **Database Operations**: CRUD, transactions, constraints
- ✅ **CSV Import**: Parsing, validation, error handling
- ✅ **API Endpoints**: Authentication, authorization, error responses
- ✅ **Sync Logic**: Retry mechanisms, conflict resolution
- ✅ **Edge Cases**: Malformed data, network failures, race conditions

### Test Data

Tests use isolated test databases and automatically clean up:

```bash
# Test files are created in:
./tests/data/test.db
./tests/data/test_salt.txt

# And automatically deleted after each test
```

## 🚀 Deployment

### Production Checklist

1. **Environment Variables**:
   ```env
   NODE_ENV=production
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your_production_service_role_key
   JWT_SECRET=secure_random_string
   ```

2. **Database Migration**:
   - Run `supabase-migration.sql` in production Supabase
   - Verify RLS policies are enabled
   - Test connection with production credentials

3. **Security Hardening**:
   - Use strong JWT secrets
   - Configure CORS for production domains
   - Set up proper rate limiting
   - Use HTTPS only

4. **Process Management**:
   ```bash
   # Using PM2
   npm install -g pm2
   pm2 start src/index.js --name attendance-backend
   
   # Using Docker
   docker build -t attendance-backend .
   docker run -d --env-file .env -p 3001:3001 attendance-backend
   ```

### Docker Deployment

```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY src/ ./src/
EXPOSE 3001
CMD ["npm", "start"]
```

## 🔧 Troubleshooting

### Common Issues

#### 1. Database Connection Errors
```
Error: Failed to connect to database
```
**Solution**: Check Supabase credentials in `.env` file, verify network connectivity.

#### 2. Authentication Failures
```
Error: Invalid or expired token
```
**Solution**: Verify JWT token is valid, check user has correct `school_id` in app_metadata.

#### 3. RLS Access Denied
```
Error: new row violates row-level security policy
```
**Solution**: Ensure user's `school_id` matches and school has active trial/paid status.

#### 4. Salt File Permissions
```
Error: Salt file permissions too open
```
**Solution**: 
```bash
chmod 600 ./data/salt.txt
```

#### 5. Sync Failures
```
Error: Sync failed - connection timeout
```
**Solution**: Check internet connectivity, verify Supabase status, retry with exponential backoff.

### Debug Mode

Enable verbose logging:

```bash
NODE_ENV=development npm run dev
# Shows detailed request/response logs and database queries
```

### Health Checks

Monitor system health:

```bash
# Check API health
curl http://localhost:3001/health

# Check database status
npm run cli status

# Test Supabase connection
curl -X GET http://localhost:3001/api/admin/test-connection
```

## 📞 Support

### Getting Help

1. **Documentation**: Check this README and inline code comments
2. **Issues**: Create GitHub issues for bugs or feature requests  
3. **Discussions**: Use GitHub Discussions for questions
4. **Email**: Contact support team for urgent issues

### Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Run tests (`npm test`)
4. Commit changes (`git commit -m 'Add amazing feature'`)
5. Push to branch (`git push origin feature/amazing-feature`)
6. Open Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🏁 Quick Command Reference

```bash
# Initial setup
npm install && cp .env.example .env && npm run cli init

# Import data
npm run cli import-roster roster.csv --dry-run
npm run cli import-roster roster.csv

# Run server
npm run dev                 # Development
npm start                   # Production

# Sync operations  
npm run cli sync            # Sync all data
npm run cli status          # Check status

# Testing
npm test                    # Run all tests
npm run test:watch          # Watch mode

# Maintenance
npm run cli init --force    # Reset database
```

**Happy coding! 🎉**
