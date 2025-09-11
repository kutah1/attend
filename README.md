# Privacy-First School Attendance System

A comprehensive, privacy-preserving school attendance management system with local PII storage, cloud anonymization, and multi-tenant architecture.

## 🏗️ System Architecture

### Components

1. **Privacy Engine** (`/privacy-engine/`) - Standalone tokenization engine
2. **Backend API** (`/attendance-backend/`) - Node.js/Express server with SQLite + Supabase
3. **Frontend** (`/attendance-system/`) - React application with offline-first design

### Data Flow

```
CSV Roster → Privacy Engine → Local SQLite (PII) → Backend API → Supabase (Anonymized)
                                    ↓
                               Frontend ← Enhanced API ← Auth Context
```

## 🔐 Privacy Architecture

### Local PII Storage
- Student names and IDs stored only in local SQLite
- Per-school salt for deterministic tokenization
- HMAC-SHA256 tokens for cloud sync

### Cloud Anonymization
- Only tokens, attendance status, and metadata synced to cloud
- No PII ever leaves the school premises
- Row Level Security (RLS) enforces multi-tenant isolation

## 🚀 Quick Setup

### 1. Backend Setup

```bash
cd attendance-backend
cp .env.example .env
# Configure your Supabase credentials in .env
npm install
npm run init
```

### 2. Privacy Engine Setup

```bash
cd privacy-engine
npm install
./src/cli.js init
./src/cli.js import-roster path/to/roster.csv
```

### 3. Frontend Setup

```bash
cd attendance-system
cp .env.example .env
# Configure VITE_API_BASE_URL and Supabase credentials
npm install
npm run dev
```

### 4. Database Setup

```bash
cd attendance-backend
# Run the migration in your Supabase SQL editor
cat migrations/001_initial_schema.sql
```

## 📁 Project Structure

```
attendance/
├── privacy-engine/          # Standalone tokenization CLI
│   ├── src/
│   │   ├── privacyEngine.js    # Core tokenization logic
│   │   ├── rosterImporter.js   # CSV import & validation
│   │   └── cli.js              # Command-line interface
│   └── package.json
│
├── attendance-backend/      # Node.js/Express API server
│   ├── src/
│   │   ├── config/             # Environment configuration
│   │   ├── middleware/         # Auth, security, validation
│   │   ├── models/             # SQLite database models
│   │   ├── routes/             # API endpoints (admin, school)
│   │   ├── services/           # Business logic (sync, Supabase)
│   │   ├── utils/              # Crypto helpers, utilities
│   │   ├── cli/                # Backend CLI commands
│   │   └── index.js            # Express server entry point
│   ├── migrations/         # Supabase SQL schema
│   ├── tests/              # Unit and integration tests
│   └── package.json
│
└── attendance-system/       # React frontend application
    ├── src/
    │   ├── api/                # API clients (enhanced, backend, legacy)
    │   ├── components/         # React components by feature
    │   ├── contexts/           # Authentication context
    │   ├── pages/              # Page-level components
    │   ├── utils/              # Helper utilities
    │   └── App.jsx             # Main application component
    └── package.json
```

## 🔧 Configuration

### Environment Variables

#### Backend (`.env`)
```env
NODE_ENV=development
PORT=3001
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
LOCAL_DB_PATH=./data/local.db
SALT_FILE_PATH=./data/salt.txt
JWT_SECRET=your_jwt_secret
```

#### Frontend (`.env`)
```env
VITE_API_BASE_URL=http://localhost:3001/api
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_anon_key
VITE_ENABLE_BACKEND_API=true
```

## 📊 Database Schema

### Local SQLite (Privacy Engine)
- `students_local` - Full PII data with tokens
- `classes_local` - Class information with tokens  
- `attendance_local` - Local attendance records
- `outbox` - Sync queue for cloud updates

### Supabase Cloud (Anonymized)
- `schools` - School configurations and trial status
- `students_cloud` - Anonymized student records (tokens only)
- `attendance_cloud` - Anonymized attendance data
- Row Level Security enforces per-school isolation

## 🔄 API Architecture

### Enhanced API Pattern
The frontend uses an "Enhanced API" that intelligently routes between:
1. **Backend API** - New Node.js server (preferred)
2. **Legacy API** - Original mock system (fallback)

```javascript
// Automatic fallback with normalized responses
const result = await enhancedApi.getStudents();
// Returns: { success: boolean, data: any[], error: string }
```

### Backend API Endpoints

#### School Routes (`/api/school/`) - Requires Auth
- `POST /sync` - Start sync process
- `GET /sync/status` - Get sync status  
- `GET /stats` - Local database statistics

#### Attendance Routes (`/api/attendance/`) - Requires Auth
- `GET /:id` - Get attendance record with version
- `PUT /:id` - Update attendance with version control
- `POST /` - Create new attendance record
- `GET /:id/history` - Get version history
- `POST /:id/resolve` - Resolve version conflicts
- `POST /batch` - Batch create attendance records
- `PUT /batch` - Batch update with version control
- `GET /recent` - Get recent attendance records

#### Student Routes (`/api/students/`) - Requires Auth
- `GET /by-class/:token` - Students by class
- `GET /:id` - Get student with version
- `PUT /:id` - Update student with version control
- `GET /:id/history` - Get student version history

#### Class Routes (`/api/classes/`) - Requires Auth
- `GET /` - List all classes
- `GET /:id` - Get class with version
- `PUT /:id` - Update class with version control
- `GET /:id/history` - Get class version history

#### Admin Routes (`/api/admin/`) - Admin Only
- `GET /schools` - List all schools
- `POST /schools` - Create new school
- `POST /schools/:id/admin` - Create admin user
- `GET /stats` - System statistics

## 🛡️ Security Features

### Authentication & Authorization
- Supabase Auth with JWT tokens
- School ID in `app_metadata` for multi-tenancy
- Row Level Security (RLS) policies
- Trial/payment status enforcement
- Automatic API key rotation with overlap periods
- HMAC request signing for secure communication
- Brute force protection with rate limiting and lockouts
- Comprehensive audit logging system

### Privacy Protection
- Local-only PII storage
- Deterministic tokenization with per-school salts
- Zero PII in cloud databases
- Encrypted local storage options
- Version control and conflict resolution
- Data integrity verification

### API Security
- Automatic API key rotation every 24 hours
- 1-hour overlap period for smooth transitions
- Request signing with HMAC-SHA256
- Timestamp validation and nonce checking
- Rate limiting with progressive delays
- Account lockout after failed attempts

### Data Protection
- Parameterized SQL queries
- Input validation and sanitization
- Query builder with type safety
- SQL injection prevention
- XSS protection headers
- CSRF token validation

### Audit & Monitoring
- Comprehensive event logging
- Secure, encrypted audit trails
- Automatic log rotation
- Tamper-evident logging
- Version history tracking
- Change tracking and conflict detection

### Version Control
- Optimistic concurrency control
- Three-way merge strategy
- Automatic conflict detection
- User-friendly conflict resolution UI
- Version history with rollback capability
- Secure sync protocol

### Rate Limiting & Security
- Express rate limiting by IP
- Helmet security headers
- CORS configuration
- Input validation with Yup schemas
- Progressive rate limiting
- Intelligent brute force detection

### Backup and Restore
The privacy engine includes a secure, password-protected backup and restore mechanism to prevent data loss from hardware failure. This is a critical operational task for any school administrator.

- **Encrypted Backups**: Uses AES-256-GCM to encrypt a compressed archive of the local database and salt file.
- **Password Protection**: Backups are useless without the administrator-provided password, which is never stored.
- **CLI Commands**: Easy-to-use commands for creating and restoring backups.

## 🧪 Testing & Development

### Run Tests
```bash
# Backend tests
cd attendance-backend && npm test

# Privacy engine tests  
cd privacy-engine && npm test
```

### Development Servers
```bash
# Backend API (port 3001)
cd attendance-backend && npm run dev

# Frontend (port 5173) 
cd attendance-system && npm run dev
```

### CLI Commands
```bash
# Privacy Engine
privacy-engine init                           # Initialize system
privacy-engine import-roster roster.csv       # Import student data
privacy-engine status                         # Check system status
privacy-engine tokenize student "STU001"      # Generate token
privacy-engine backup ./backup.enc            # Create secure backup
privacy-engine restore ./backup.enc           # Restore from backup

# Backend API
attendance-backend-cli init                   # Initialize database
attendance-backend-cli sync                   # Sync to cloud
attendance-backend-cli status                 # System status
```

## 🎯 Trial & Monetization

### Trial System
- 14-day free trial per school
- Automatic access suspension after trial
- Grace period with read-only access
- Admin dashboard for trial management

### Payment Integration Ready
- School status flags (`is_legit_customer`)
- Usage tracking and analytics
- Billing hooks and notifications
- Conversion funnel monitoring

## 📈 Scalability Considerations

### Current Capacity
- Handles 10,000+ students per school
- Multi-school deployment ready
- Efficient indexing and queries
- Background sync processing

### Growth Path
- PostgreSQL partitioning by school/date
- Redis caching for frequent queries  
- Horizontal scaling with load balancers
- CDN integration for static assets

## 🔍 Monitoring & Observability

### Health Checks
- `/health` endpoint for service monitoring
- Database connectivity checks
- Sync status monitoring
- Error rate tracking

### Logging
- Structured JSON logging
- Request/response tracing
- Error aggregation
- Performance metrics

## 🚀 Deployment

### Production Checklist
- [ ] Configure production environment variables
- [ ] Set up Supabase production project
- [ ] Run database migrations
- [ ] Configure domain and SSL
- [ ] Set up monitoring and alerts
- [ ] Initialize school admin accounts
- [ ] Test sync and backup procedures

### Docker Deployment (Optional)
```bash
# Build and run with Docker Compose
docker-compose up -d
```

## 📞 Support & Documentation

### API Documentation
- Interactive API docs at `/api` endpoint
- OpenAPI/Swagger integration ready
- Postman collection available

### Troubleshooting
- Check `/health` endpoints for service status
- Verify environment variable configuration
- Review logs for specific error messages
- Test database connectivity and permissions

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

**Built with privacy-first principles for schools worldwide** 🎓