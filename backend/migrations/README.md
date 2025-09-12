# Database Migrations

This directory contains SQL migration files for the Supabase database schema.

## Files

- `001_initial_schema.sql` - Initial database schema with tables, RLS policies, functions, and indexes

## How to Apply Migrations

### Option 1: Using Supabase Dashboard (Recommended)

1. Open your Supabase project dashboard
2. Go to the SQL Editor
3. Copy the contents of `001_initial_schema.sql`
4. Paste and run the migration
5. Verify tables and policies are created correctly

### Option 2: Using Supabase CLI

```bash
# If you have supabase CLI installed
supabase db reset --linked
supabase db push
```

### Option 3: Manual via psql

```bash
# Connect to your Supabase database
psql "postgresql://postgres:[PASSWORD]@[HOST]:5432/postgres"

# Run the migration
\i migrations/001_initial_schema.sql
```

## Migration Contents

The initial migration includes:

- **Tables**: `schools`, `students_cloud`, `attendance_cloud`, `keys_issued`
- **Functions**: `current_school_id()`, `school_has_access()`
- **RLS Policies**: Multi-tenant security enforcement
- **Indexes**: Performance optimization for queries
- **Views**: `school_usage_summary` for analytics
- **Triggers**: Auto-update timestamps
- **Sample Data**: Test schools for development

## Security Notes

- All tables have Row Level Security (RLS) enabled
- Users can only access data for their assigned school
- Trial/paid status is enforced at the database level
- JWT tokens must contain valid `school_id` in `app_metadata`

## Testing the Migration

After applying the migration, you can test it works correctly:

```sql
-- Check tables were created
SELECT tablename FROM pg_tables WHERE schemaname = 'public';

-- Check RLS is enabled
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';

-- Test the functions
SELECT current_school_id();
SELECT school_has_access('00000000-0000-0000-0000-000000000000');
```

## Rollback

To rollback the migration (⚠️ **DANGER: This will delete all data**):

```sql
-- Drop all objects created by the migration
DROP TABLE IF EXISTS public.attendance_cloud CASCADE;
DROP TABLE IF EXISTS public.students_cloud CASCADE;
DROP TABLE IF EXISTS public.keys_issued CASCADE;
DROP TABLE IF EXISTS public.schools CASCADE;
DROP FUNCTION IF EXISTS public.current_school_id() CASCADE;
DROP FUNCTION IF EXISTS public.school_has_access(uuid) CASCADE;
DROP VIEW IF EXISTS public.school_usage_summary CASCADE;
```
