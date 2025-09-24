# Row Level Security (RLS) Configuration for Supabase

This guide explains how to set up Row Level Security (RLS) for the Attendance Management System's Supabase database. RLS ensures that each school can only access their own data, providing multi-tenant security in the cloud.

## Table of Contents

- [Introduction](#introduction)
- [RLS Policies Overview](#rls-policies-overview)
- [Setting Up RLS](#setting-up-rls)
  - [Step 1: Enable RLS on Tables](#step-1-enable-rls-on-tables)
  - [Step 2: Create Policies](#step-2-create-policies)
- [Testing RLS Policies](#testing-rls-policies)
- [Troubleshooting](#troubleshooting)

## Introduction

Row Level Security (RLS) in Supabase allows us to restrict access to data at the row level based on the authenticated user's identity. For our attendance system, we need to ensure that:

1. Schools can only access their own data
2. Teachers can only access data for their assigned school
3. Data is protected even if API endpoints have bugs

## RLS Policies Overview

We'll implement the following policies for each table:

| Table | Policy | Description |
|-------|--------|-------------|
| `schools` | `schools_isolation` | Schools can only read their own data |
| `classes` | `classes_school_isolation` | Classes can only be accessed by their associated school |
| `teachers_cloud` | `teachers_school_isolation` | Teachers can only be accessed by their associated school |
| `students_cloud` | `students_school_isolation` | Students can only be accessed by their associated school |
| `attendance` | `attendance_school_isolation` | Attendance records can only be accessed by their associated school |
| `audit_logs` | `audit_logs_school_isolation` | Audit logs can only be accessed by their associated school |

## Setting Up RLS

### Step 1: Enable RLS on Tables

Run these SQL commands in the Supabase SQL Editor to enable RLS on all tables:

```sql
-- Enable RLS on all tables
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers_cloud ENABLE ROW LEVEL SECURITY;
ALTER TABLE students_cloud ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_counters ENABLE ROW LEVEL SECURITY;
```

### Step 2: Create Policies

#### Schools Table

```sql
-- Schools can only read their own data
CREATE POLICY "schools_isolation" 
ON schools
USING (
  auth.uid() = id OR 
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);
```

#### Classes Table

```sql
-- Classes can only be accessed by their associated school
CREATE POLICY "classes_school_isolation" 
ON classes
USING (
  school_id = auth.uid() OR 
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);
```

#### Teachers Cloud Table

```sql
-- Teachers can only be accessed by their associated school
CREATE POLICY "teachers_school_isolation" 
ON teachers_cloud
USING (
  school_id = auth.uid() OR 
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);
```

#### Students Cloud Table

```sql
-- Students can only be accessed by their associated school
CREATE POLICY "students_school_isolation" 
ON students_cloud
USING (
  school_id = auth.uid() OR 
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);
```

#### Attendance Table

```sql
-- Attendance records can only be accessed by their associated school
CREATE POLICY "attendance_school_isolation" 
ON attendance
USING (
  school_id = auth.uid() OR 
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);
```

#### Audit Logs Table

```sql
-- Audit logs can only be accessed by their associated school
CREATE POLICY "audit_logs_school_isolation" 
ON audit_logs
USING (
  school_id = auth.uid() OR 
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin' OR
  school_id IS NULL
);
```

#### Plan Events Table

```sql
-- Plan events can only be accessed by their associated school
CREATE POLICY "plan_events_school_isolation" 
ON plan_events
USING (
  school_id = auth.uid() OR 
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);
```

#### Usage Counters Table

```sql
-- Usage counters can only be accessed by their associated school
CREATE POLICY "usage_counters_school_isolation" 
ON usage_counters
USING (
  school_id = auth.uid() OR 
  auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
);
```

## Setting Up Authentication

For RLS to work, you need to authenticate your API requests with Supabase. Follow these steps:

1. Create a new Supabase project in the Supabase dashboard
2. Set up authentication methods (email, magic link, etc.)
3. Add schools as users in your authentication system
4. Update your .env file with Supabase authentication details:

```
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=your-anon-key
SUPABASE_JWT_SECRET=your-jwt-secret
```

## Integrating with the Backend

Update your `supabaseService.js` to include authentication:

```javascript
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Function to sign in as a school (to be used before syncing data)
async function signInAsSchool(schoolId) {
  // This is a simplified example - you would typically use JWT or similar
  // to authenticate as the school
  const { data, error } = await supabase.auth.signIn({
    id: schoolId
  });
  
  if (error) throw error;
  return data;
}

// Update your sync functions to first authenticate as the school
static async syncSchool(school) {
  await signInAsSchool(school.id);
  
  // Your existing sync code...
}
```

## Testing RLS Policies

To test your RLS policies:

1. Create a few test schools in Supabase
2. Create users for each school in Supabase Auth
3. Sign in as School A and verify you can only see School A's data
4. Sign in as School B and verify you can only see School B's data
5. Try direct SQL queries to ensure RLS blocks cross-school access

## Troubleshooting

Common issues and solutions:

1. **No data visible after enabling RLS**: Make sure you're authenticated and have the correct policies
2. **Authentication failing**: Check your JWT configuration and token expiry
3. **Cross-school data leakage**: Review your policies to ensure they correctly filter by school_id
4. **Admin access not working**: Verify the JWT contains the correct app_metadata

Remember that RLS is your last line of defense for data isolation. Always validate permissions in your API layer too for defense in depth.