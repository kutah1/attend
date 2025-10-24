fix all errors in the gamification system that you created in the backend this was the logs 
after I tested the gamification endpoints and fix logical errors in the endpoints for the gamification 
okay
[dotenv@17.2.2] injecting env (5) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
Initializing Supabase client...
Supabase client initialized successfully.
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
[dotenv@17.2.2] injecting env (0) from .env -- tip: 📡 version env with Radar: https://dotenvx.com/radar
Database initialized successfully
All migrations applied successfully
Attendance backend listening on port 5000
Supabase connection successful!
✅ Supabase connection successful!
[nodemon] restarting due to changes...
[nodemon] restarting due to changes...
[nodemon] starting `node server.js`
[dotenv@17.2.2] injecting env (5) from .env -- tip: 📡 auto-backup env with Radar: https://dotenvx.com/radar
Initializing Supabase client...
Supabase client initialized successfully.
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
[dotenv@17.2.2] injecting env (0) from .env -- tip: 📡 version env with Radar: https://dotenvx.com/radar
Database initialized successfully
All migrations applied successfully
Attendance backend listening on port 5000
Supabase connection successful!
✅ Supabase connection successful!
[nodemon] restarting due to changes...
[nodemon] starting `node server.js`
[dotenv@17.2.2] injecting env (5) from .env -- tip: 📡 version env with Radar: https://dotenvx.com/radar
Initializing Supabase client...
Supabase client initialized successfully.
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
[dotenv@17.2.2] injecting env (0) from .env -- tip: 📡 observe env with Radar: https://dotenvx.com/radar
Database initialized successfully
All migrations applied successfully
Attendance backend listening on port 5000
Supabase connection successful!
✅ Supabase connection successful!
[nodemon] restarting due to changes...
[nodemon] restarting due to changes...
[nodemon] starting `node server.js`
[dotenv@17.2.2] injecting env (5) from .env -- tip: ⚙️  suppress all logs with { quiet: true }
Initializing Supabase client...
Supabase client initialized successfully.
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
[dotenv@17.2.2] injecting env (0) from .env -- tip: 📡 auto-backup env with Radar: https://dotenvx.com/radar
Database initialized successfully
All migrations applied successfully
Attendance backend listening on port 5000
Supabase connection successful!
✅ Supabase connection successful!
[nodemon] restarting due to changes...
[nodemon] restarting due to changes...
[nodemon] starting `node server.js`
[dotenv@17.2.2] injecting env (5) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
Initializing Supabase client...
Supabase client initialized successfully.
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
[dotenv@17.2.2] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' } 
Database initialized successfully
All migrations applied successfully
Attendance backend listening on port 5000
Supabase connection successful!
✅ Supabase connection successful!
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
GET /schools 200 1146.737 ms - 389
PUT /schools/9b48ecd6-8b66-4654-aa28-1f6d912e13ff 200 394.694 ms - 127
Error syncing audit log to Supabase: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error syncing audit log to cloud: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
GET /teachers 200 114.117 ms - 781
Login attempt: TCHR-001
Finding teacher with teacher_code: TCHR-001
Teacher found: Yes
Login successful for user: Head Teacher
POST /auth/login 200 210.530 ms - 471
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
Login attempt: TCHR-001
Finding teacher with teacher_code: TCHR-001
Teacher found: Yes
POST /auth/login 401 2560.039 ms - 33
Login attempt: TCHR-001
Finding teacher with teacher_code: TCHR-001
Teacher found: Yes
Login successful for user: Head Teacher
POST /auth/login 200 222.864 ms - 471
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
GET /auth/verify 200 1089.489 ms - 199
GET /auth/profile 200 52.751 ms - 204
PUT //schools/5d9736f3-7696-489f-bd15-5974cf606cef 404 74.111 ms - 21
PUT /schools/5d9736f3-7696-489f-bd15-5974cf606cef 404 51.987 ms - 28
GET /schools 200 4.195 ms - 383
PUT /schools/9b48ecd6-8b66-4654-aa28-1f6d912e13ff 200 229.533 ms - 127
Error syncing audit log to Supabase: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error syncing audit log to cloud: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
GET /classes?school_id=9b48ecd6-8b66-4654-aa28-1f6d912e13ff 200 15.726 ms - 187
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
POST /classes 201 1981.000 ms - 192
Error syncing audit log to Supabase: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error syncing audit log to cloud: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
GET /classes?school_id=9b48ecd6-8b66-4654-aa28-1f6d912e13ff 200 6.380 ms - 380
DELETE //classes/7fd9a467-9ef6-4dc8-a860-e6e1384af657 404 1.143 ms - 21
DELETE /classes/7fd9a467-9ef6-4dc8-a860-e6e1384af657 204 594.240 ms - -
Error syncing audit log to Supabase: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error syncing audit log to cloud: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error in requireProPlan middleware: TypeError: Cannot read properties of undefined (reading 'plan_code')
    at requireProPlan (file:///C:/Users/james/Desktop/attendance/backend2/middleware/plan.js:6:16)
GET /gamification/teacher-leaderboard?school_id=9b48ecd6-8b66-4654-aa28-1f6d912e13ff 500 318.573 ms - 33
All migrations applied successfully
Attendance backend listening on port 5000
Supabase connection successful!
✅ Supabase connection successful!
[nodemon] restarting due to changes...
[nodemon] restarting due to changes...
[nodemon] starting `node server.js`
[dotenv@17.2.2] injecting env (5) from .env -- tip: 🔐 prevent building .env in docker: https://dotenvx.com/prebuild
Initializing Supabase client...
Supabase client initialized successfully.
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
[dotenv@17.2.2] injecting env (0) from .env -- tip: ⚙️  specify custom .env file path with { path: '/custom/path/.env' } 
Database initialized successfully
All migrations applied successfully
Attendance backend listening on port 5000
Supabase connection successful!
✅ Supabase connection successful!
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
GET /schools 200 1146.737 ms - 389
PUT /schools/9b48ecd6-8b66-4654-aa28-1f6d912e13ff 200 394.694 ms - 127
Error syncing audit log to Supabase: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error syncing audit log to cloud: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
GET /teachers 200 114.117 ms - 781
Login attempt: TCHR-001
Finding teacher with teacher_code: TCHR-001
Teacher found: Yes
Login successful for user: Head Teacher
POST /auth/login 200 210.530 ms - 471
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
Login attempt: TCHR-001
Finding teacher with teacher_code: TCHR-001
Teacher found: Yes
POST /auth/login 401 2560.039 ms - 33
Login attempt: TCHR-001
Finding teacher with teacher_code: TCHR-001
Teacher found: Yes
Login successful for user: Head Teacher
POST /auth/login 200 222.864 ms - 471
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
GET /auth/verify 200 1089.489 ms - 199
GET /auth/profile 200 52.751 ms - 204
PUT //schools/5d9736f3-7696-489f-bd15-5974cf606cef 404 74.111 ms - 21
PUT /schools/5d9736f3-7696-489f-bd15-5974cf606cef 404 51.987 ms - 28
GET /schools 200 4.195 ms - 383
PUT /schools/9b48ecd6-8b66-4654-aa28-1f6d912e13ff 200 229.533 ms - 127
Error syncing audit log to Supabase: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error syncing audit log to cloud: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
GET /classes?school_id=9b48ecd6-8b66-4654-aa28-1f6d912e13ff 200 15.726 ms - 187
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
POST /classes 201 1981.000 ms - 192
Error syncing audit log to Supabase: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error syncing audit log to cloud: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
GET /classes?school_id=9b48ecd6-8b66-4654-aa28-1f6d912e13ff 200 6.380 ms - 380
DELETE //classes/7fd9a467-9ef6-4dc8-a860-e6e1384af657 404 1.143 ms - 21
DELETE /classes/7fd9a467-9ef6-4dc8-a860-e6e1384af657 204 594.240 ms - -
Error syncing audit log to Supabase: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error syncing audit log to cloud: {
  code: '23503',
  details: 'Key (school_id)=(9b48ecd6-8b66-4654-aa28-1f6d912e13ff) is not present in table "schools".',
  hint: null,
  message: 'insert or update on table "audit_logs" violates foreign key constraint "audit_logs_school_id_fkey"'
}
Error in requireProPlan middleware: TypeError: Cannot read properties of undefined (reading 'plan_code')
    at requireProPlan (file:///C:/Users/james/Desktop/attendance/backend2/middleware/plan.js:6:16)
GET /gamification/teacher-leaderboard?school_id=9b48ecd6-8b66-4654-aa28-1f6d912e13ff 500 318.573 ms - 33
Testing Supabase connection...
Testing Supabase connection to URL: Set, Key: Set
Supabase connection successful!
✅ Supabase connection successful!
Token verification failed: TokenExpiredError: jwt expired
    at C:\Users\james\Desktop\attendance\backend2\node_modules\jsonwebtoken\verify.js:190:21
    at getSecret (C:\Users\james\Desktop\attendance\backend2\node_modules\jsonwebtoken\verify.js:97:14)
    at module.exports [as verify] (C:\Users\james\Desktop\attendance\backend2\node_modules\jsonwebtoken\verify.js:101:10)
    at requireAuth (file:///C:/Users/james/Desktop/attendance/backend2/middleware/auth.js:31:27)
    at Layer.handleRequest (C:\Users\james\Desktop\attendance\backend2\node_modules\router\lib\layer.js:152:17)
    at next (C:\Users\james\Desktop\attendance\backend2\node_modules\router\lib\route.js:157:13)
    at Route.dispatch (C:\Users\james\Desktop\attendance\backend2\node_modules\router\lib\route.js:117:3)
    at handle (C:\Users\james\Desktop\attendance\backend2\node_modules\router\index.js:435:11)
    at Layer.handleRequest (C:\Users\james\Desktop\attendance\backend2\node_modules\router\lib\layer.js:152:17)
    at C:\Users\james\Desktop\attendance\backend2\node_modules\router\index.js:295:15 {
  expiredAt: 2025-09-26T10:24:02.000Z
}
GET /gamification/teacher-leaderboard?school_id=9b48ecd6-8b66-4654-aa28-1f6d912e13ff 401 932.814 ms - 38
Login attempt: TCHR-001
Finding teacher with teacher_code: TCHR-001
Teacher found: Yes
Login successful for user: Head Teacher
POST /auth/login 200 247.134 ms - 471
Error in requireProPlan middleware: TypeError: Cannot read properties of undefined (reading 'plan_code')
    at requireProPlan (file:///C:/Users/james/Desktop/attendance/backend2/middleware/plan.js:6:16)
GET /gamification/teacher-leaderboard?school_id=9b48ecd6-8b66-4654-aa28-1f6d912e13ff 500 33.858 ms - 33