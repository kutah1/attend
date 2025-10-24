# Attendance App MVP Backend Implementation

This implementation follows the requirements specified in the Continuation.md file, focusing on creating a local-first, privacy-focused attendance management system with cloud sync capabilities.

## Implemented Features

### Stage 0 — Setup
- Express.js server with health endpoint
- SQLite local database configuration
- Basic middleware setup (cors, helmet, morgan)

### Stage 1 — Core CRUD + Approval + Attendance
- CRUD endpoints for schools, classes, teachers, and students
- Teacher approval workflow
- Attendance marking (single + bulk)
- Conflict resolution using latest-update-wins strategy
- Audit logging for all changes

### Stage 2 — Reports
- Class reports with date range filtering
- Student reports with full history and attendance percentages

### Stage 3 — Backup / CSV
- CSV export functionality for attendance data
- CSV import with validation and conflict handling

### Stage 4 — Plans
- Plan management with different tiers (free, basic, pro, enterprise)
- Plan enforcement middleware for feature gating

### Stage 5 — Gamification
- Teacher leaderboard based on activity
- Class attendance charts with trends analysis

### Additional Features
- Supabase cloud sync for non-PII data
- Conflict resolution between local and cloud data
- Manual sync endpoints for push/pull operations
- Test suite for key functionality

## Cloud Sync Architecture

The system implements an offline-first architecture:
- All data is stored locally in SQLite
- Non-PII data is synced to Supabase for cloud backup
- Conflict resolution uses the "latest update wins" strategy
- Conflicts are logged in the audit system for transparency
- Manual sync operations available via API endpoints
- Built-in resilience for offline operation when Supabase is unavailable
- Connection status monitoring with automatic retries

## Getting Started

1. Copy `.env.example` to `.env` and configure with your Supabase credentials:
   ```
   cp .env.example .env
   ```
2. Update the `.env` file with your specific configuration:
   - `SUPABASE_URL`: Your Supabase project URL
   - `SUPABASE_KEY`: Your Supabase anon/public key
   - `JWT_SECRET`: A secure random string for JWT token encryption
   - `DEVICE_SALT`: Salt value for local encryption
   
3. Install dependencies:
   ```
   npm install
   ```
   
4. Run the server in development mode:
   ```
   npm run dev
   ```
   
5. Access the API at the configured port (default: http://localhost:5000)

## API Endpoints

### Core Endpoints
- `GET /health` - Check API status
- `POST /schools` - Create a school
- `POST /classes` - Create a class
- `POST /teachers` - Register a teacher (unapproved)
- `POST /teachers/:id/approve` - Approve a teacher
- `POST /students` - Add a student
- `POST /attendance/mark` - Mark attendance for a student
- `POST /attendance/mark/bulk` - Mark attendance for multiple students
- `GET /attendance` - Get attendance records with filters

### Report Endpoints
- `GET /reports/class/:id` - Get attendance report for a class
- `GET /reports/student/:id` - Get attendance report for a student

### Backup Endpoints
- `POST /backup/csv` - Export attendance data as CSV
- `POST /backup/restore` - Import attendance data from CSV

### Admin Endpoints
- `GET /admin/plan/:school_id` - Get plan information for a school
- `PUT /admin/plan/:school_id` - Update a school's plan
- `GET /admin/plans` - Get all available plans

### Gamification Endpoints
- `GET /gamification/teacher-leaderboard` - Get teacher leaderboard
- `GET /gamification/class/:id/charts` - Get charts for a class

### Sync Endpoints
- `POST /sync/push` - Push local changes to cloud
- `POST /sync/pull` - Pull cloud changes to local
- `GET /sync/status` - Check sync status

## Testing

Run tests with:
```
npm test
```

## Dependencies

- Express.js - API framework
- SQLite3 - Local database
- Supabase - Cloud storage
- CSV libraries for import/export
- Various security middleware (helmet, cors, etc.)

## Offline-First Capability

The application is designed to work seamlessly both online and offline:

- All core functionality works without internet connection
- Local SQLite database ensures data persistence
- Automatic detection of Supabase availability
- Graceful handling of connection issues
- Background sync when connection is restored
- Status indicators for sync state
- Manual sync triggers for user control

## Security Considerations

- PII data is stored locally only
- Cloud sync only includes non-PII data
- All state changes are logged in audit system
- Authentication middleware protects sensitive endpoints
- Rate limiting prevents abuse