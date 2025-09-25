# PII Fields Migration Plan

## Overview

This document outlines the plan to add missing PII (Personally Identifiable Information) fields to the backend database schema without breaking existing functionality. The application follows a privacy-first approach where PII is stored locally in the client's IndexedDB, while the backend stores only non-PII identifiers.

## Privacy Architecture Reminder

According to the application's architecture:

- PII (student names, teacher emails) should stay in local IndexedDB
- Cloud storage (Supabase) stores only non-PII identifiers (student_code, teacher_code, etc.)
- SQLite database in the backend can store PII for local deployment scenarios

## Missing PII Fields

### Students Table

```sql
-- Add these fields to the students table
ALTER TABLE students ADD COLUMN first_name TEXT;
ALTER TABLE students ADD COLUMN last_name TEXT;
```

### Teachers Table

```sql
-- Add these fields to the teachers table
ALTER TABLE teachers ADD COLUMN full_name TEXT;
ALTER TABLE teachers ADD COLUMN email TEXT;
ALTER TABLE teachers ADD COLUMN phone TEXT;
```

## Implementation Strategy

Since the application follows a privacy-first approach, we'll add these fields to the backend SQLite database but ensure they're not synchronized to cloud storage (Supabase). This allows the backend to:

1. Store PII when needed for local deployment scenarios
2. Accept PII from the frontend during registration/creation
3. Maintain compatibility with the frontend that expects these fields

### Migration Steps

1. **Create database migration script**
   - Add new columns to the appropriate tables
   - Make columns nullable to maintain compatibility with existing records

2. **Update model classes**
   - Modify Student.js and Teacher.js to handle the new PII fields
   - Update create/update methods to accept and store these fields

3. **Update controllers to handle PII**
   - Ensure controllers properly handle the new fields
   - Add appropriate validation for email formats, etc.

4. **Update SupabaseService sync methods**
   - Modify syncStudent and syncTeacher to exclude PII fields when sending to Supabase
   - Ensure PII fields are only stored in the local SQLite database

### Code Changes

#### 1. Student Model Updates

```javascript
// Student.js - create method update
static async create(studentData) {
  const db = await getDbConnection();
  const id = uuidv4();
  
  // Generate a unique student code
  const studentCount = await db.get(
    'SELECT COUNT(*) as count FROM students WHERE school_id = ?', 
    [studentData.school_id]
  );
  const studentCode = `STU-${String(studentCount.count + 1).padStart(3, '0')}`;
  
  try {
    await db.run(
      'INSERT INTO students (id, student_code, class_id, school_id, first_name, last_name) VALUES (?, ?, ?, ?, ?, ?)',
      [
        id, 
        studentCode, 
        studentData.class_id, 
        studentData.school_id, 
        studentData.first_name || null, 
        studentData.last_name || null
      ]
    );
    
    const student = await db.get('SELECT * FROM students WHERE id = ?', [id]);
    return student;
  } catch (error) {
    console.error('Error creating student:', error);
    throw error;
  } finally {
    await db.close();
  }
}
```

#### 2. Teacher Model Updates

```javascript
// Teacher.js - create method update
static async create(teacherData) {
  const db = await getDbConnection();
  const id = uuidv4();
  
  // Generate a unique teacher code
  const teacherCount = await db.get(
    'SELECT COUNT(*) as count FROM teachers WHERE school_id = ?', 
    [teacherData.school_id]
  );
  const teacherCode = `TCHR-${String(teacherCount.count + 1).padStart(3, '0')}`;
  
  try {
    await db.run(
      'INSERT INTO teachers (id, teacher_code, role, school_id, approved, full_name, email, phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        id, 
        teacherCode, 
        teacherData.role || 'teacher', 
        teacherData.school_id, 
        false,
        teacherData.full_name || null, 
        teacherData.email || null, 
        teacherData.phone || null
      ]
    );
    
    const teacher = await db.get('SELECT * FROM teachers WHERE id = ?', [id]);
    return teacher;
  } catch (error) {
    console.error('Error creating teacher:', error);
    throw error;
  } finally {
    await db.close();
  }
}
```

#### 3. SupabaseService Updates

```javascript
// SupabaseService.js - syncStudent method update
static async syncStudent(student) {
  try {
    // Format data for Supabase (non-PII only)
    const supabaseStudent = {
      id: student.id,
      student_code: student.student_code,
      school_id: student.school_id,
      class_id: student.class_id,
      is_active: true,
      created_at: new Date().toISOString()
    };
    
    // Note: PII fields (first_name, last_name) are excluded from supabaseStudent
    
    // Insert or update in Supabase
    const { data, error } = await supabase
      .from('students_cloud')
      .upsert(supabaseStudent, { onConflict: 'id' });
    
    if (error) throw error;
    
    return data;
  } catch (error) {
    console.error('Error syncing student to Supabase:', error);
    throw error;
  }
}
```

## Testing Plan

1. **Database Migration Testing**
   - Run migration on a test database
   - Verify existing records remain intact

2. **API Endpoint Testing**
   - Test creating students/teachers with PII fields
   - Verify PII fields are stored correctly in SQLite
   - Verify PII fields are not sent to Supabase during sync

3. **Frontend Integration Testing**
   - Test student/teacher creation/editing from frontend
   - Verify data syncs correctly (PII stays local)
   - Test offline operation and subsequent sync

## Rollback Plan

If issues are encountered:

1. Remove the new columns from the database schema
2. Revert code changes in models, controllers, and services
3. Update frontend to handle missing PII fields gracefully

## Conclusion

This migration adds support for PII fields in the backend SQLite database while maintaining the privacy-first architecture. The changes are backward compatible with existing records and ensure PII is not synchronized to cloud storage.