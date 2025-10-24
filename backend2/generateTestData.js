/**
 * Test Data Generator for Attendance System
 * 
 * This script populates the local database with test data
 * and attempts to synchronize it with Supabase.
 */

import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';
import { getDbConnection } from './config/db.js';
import SupabaseService from './services/supabaseService.js';
import AuditService from './services/auditService.js';

// Load environment variables
dotenv.config();

// Sample data for testing
const testData = {
  school: {
    id: uuidv4(),
    name: 'Test School',
    plan_code: 'free'
  },
  classes: [
    { id: uuidv4(), name: 'Class 1A' },
    { id: uuidv4(), name: 'Class 1B' }
  ],
  teachers: [
    { id: uuidv4(), full_name: 'John Smith', email: 'john@example.com', role: 'teacher' },
    { id: uuidv4(), full_name: 'Jane Doe', email: 'jane@example.com', role: 'headteacher' }
  ],
  students: [
    { id: uuidv4(), first_name: 'Alice', last_name: 'Johnson' },
    { id: uuidv4(), first_name: 'Bob', last_name: 'Williams' },
    { id: uuidv4(), first_name: 'Charlie', last_name: 'Brown' },
    { id: uuidv4(), first_name: 'Diana', last_name: 'Miller' }
  ]
};

/**
 * Generate test data in the database
 */
async function generateTestData() {
  console.log('Generating test data...');
  let db;
  
  try {
    db = await getDbConnection();
    await db.run('BEGIN TRANSACTION');
    
    // 1. Create school
    console.log('Creating school...');
    const school = testData.school;
    await db.run(
      'INSERT OR IGNORE INTO schools (id, name, plan_code) VALUES (?, ?, ?)',
      [school.id, school.name, school.plan_code]
    );
    
    // 2. Create classes
    console.log('Creating classes...');
    for (const cls of testData.classes) {
      await db.run(
        'INSERT OR IGNORE INTO classes (id, name, school_id) VALUES (?, ?, ?)',
        [cls.id, cls.name, school.id]
      );
    }
    
    // 3. Create teachers
    console.log('Creating teachers...');
    for (const [index, teacher] of testData.teachers.entries()) {
      const teacherCode = `TCHR-${String(index + 1).padStart(3, '0')}`;
      await db.run(
        'INSERT OR IGNORE INTO teachers_local (id, teacher_code, role, school_id, first_name, last_name, approved) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [teacher.id, teacherCode, teacher.role, school.id, teacher.full_name.split(' ')[0], teacher.full_name.split(' ')[1], true]
      );
    }
    
    // 4. Create students
    console.log('Creating students...');
    for (const [index, student] of testData.students.entries()) {
      const studentCode = `STU-${String(index + 1).padStart(3, '0')}`;
      const classId = testData.classes[index % testData.classes.length].id;
      await db.run(
        'INSERT OR IGNORE INTO students_local (id, student_code, class_id, school_id, first_name, last_name) VALUES (?, ?, ?, ?, ?, ?)',
        [student.id, studentCode, classId, school.id, student.first_name, student.last_name]
      );
    }
    
    // 5. Create some attendance records
    console.log('Creating attendance records...');
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    
    // Get all students
    const students = await db.all('SELECT * FROM students');
    const teachers = await db.all('SELECT * FROM teachers');
    
    // Create attendance for each student for today and yesterday
    for (const student of students) {
      const teacher = teachers[0]; // Use first teacher for all attendance
      
      // Today's attendance
      const todayAttendance = {
        id: uuidv4(),
        student_code: student.student_code,
        teacher_code: teacher.teacher_code,
        date: today,
        status: Math.random() > 0.2 ? 'present' : 'absent', // 80% present
        class_id: student.class_id,
        school_id: school.id,
        updated_at: new Date().toISOString()
      };
      
      await db.run(
        'INSERT OR IGNORE INTO attendance (id, student_code, teacher_code, date, status, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [todayAttendance.id, todayAttendance.student_code, todayAttendance.teacher_code, todayAttendance.date, todayAttendance.status, todayAttendance.updated_at]
      );
      
      // Yesterday's attendance
      const yesterdayAttendance = {
        id: uuidv4(),
        student_code: student.student_code,
        teacher_code: teacher.teacher_code,
        date: yesterday,
        status: Math.random() > 0.2 ? 'present' : 'absent', // 80% present
        class_id: student.class_id,
        school_id: school.id,
        updated_at: new Date(Date.now() - 86400000).toISOString()
      };
      
      await db.run(
        'INSERT OR IGNORE INTO attendance (id, student_code, teacher_code, date, status, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [yesterdayAttendance.id, yesterdayAttendance.student_code, yesterdayAttendance.teacher_code, yesterdayAttendance.date, yesterdayAttendance.status, yesterdayAttendance.updated_at]
      );
    }
    
    // 6. Create some audit logs
    console.log('Creating audit logs...');
    await AuditService.log({
      school_id: school.id,
      actor: 'system',
      action: 'TEST_DATA',
      details: { message: 'Test data created' }
    });
    
    await AuditService.log({
      school_id: school.id,
      actor: 'system',
      action: 'ATTENDANCE_MARK',
      details: { date: today, class_id: testData.classes[0].id }
    });
    
    // 7. Create plan events
    console.log('Creating plan events...');
    const planCodes = ['free', 'pro'];
    
    for (let i = 0; i < 3; i++) {
      // Create a plan event record
      await db.run(
        'INSERT OR IGNORE INTO plan_events (id, school_id, plan_code, processed, created_at) VALUES (?, ?, ?, ?, ?)',
        [
          uuidv4(),
          school.id,
          planCodes[i % planCodes.length],
          i === 0, // First one processed, others not
          new Date(Date.now() - (i * 7 * 86400000)).toISOString() // i weeks ago
        ]
      );
    }
    
    // 8. Create usage counters
    console.log('Creating usage counters...');
    // Get current month-year in format YYYY-MM
    const date = new Date();
    const currentMonthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    
    // Create a usage counter for current and previous month
    for (let i = 0; i < 2; i++) {
      const monthDate = new Date();
      monthDate.setMonth(monthDate.getMonth() - i);
      const monthYear = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
      
      await db.run(
        'INSERT OR IGNORE INTO usage_counters (id, school_id, month_year, csv_exports, classes_created, teachers_created) VALUES (?, ?, ?, ?, ?, ?)',
        [
          uuidv4(),
          school.id,
          monthYear,
          Math.floor(Math.random() * 100), // CSV exports
          Math.floor(Math.random() * 10),  // Classes created
          Math.floor(Math.random() * 5)    // Teachers created
        ]
      );
    }
    
    // Commit transaction
    await db.run('COMMIT');
    console.log('✅ Test data created successfully!');
    
  } catch (error) {
    // Rollback on error
    if (db) await db.run('ROLLBACK');
    console.error('❌ Error generating test data:', error);
    throw error;
  } finally {
    if (db) await db.close();
  }
}

/**
 * Trigger sync to Supabase
 */
async function syncToSupabase() {
  console.log('\nAttempting to sync data to Supabase...');
  
  try {
    // First check connection
    const connectionResult = await SupabaseService.testConnection();
    if (!connectionResult.connected) {
      console.log('❌ Cannot sync - Supabase connection not available');
      return false;
    }
    
    // Perform the sync
    const result = await SupabaseService.syncPendingChanges();
    
    console.log('Sync result:', result);
    
    if (result.synced > 0) {
      console.log('✅ Successfully synced records to Supabase!');
      return true;
    } else {
      console.log('❌ Failed to sync records to Supabase.');
      return false;
    }
  } catch (error) {
    console.error('❌ Error syncing to Supabase:', error);
    return false;
  }
}

/**
 * Check record counts in the database
 */
async function checkRecordCounts() {
  console.log('\nChecking record counts in local database:');
  let db;
  
  try {
    db = await getDbConnection();
    
    // Check number of records in each table
    const tables = ['schools', 'classes', 'teachers', 'students', 'attendance', 'audit_logs', 'plan_events', 'usage_counters'];
    
    for (const table of tables) {
      const result = await db.get(`SELECT COUNT(*) as count FROM ${table}`);
      console.log(`- ${table}: ${result.count} records`);
    }
  } catch (error) {
    console.error('❌ Error checking record counts:', error);
  } finally {
    if (db) await db.close();
  }
}

// Main function to run the script
async function main() {
  try {
    // Generate test data
    await generateTestData();
    
    // Small delay to ensure DB connections are properly closed
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Check record counts
    await checkRecordCounts();
    
    // Another small delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Sync to Supabase
    await syncToSupabase();
    
    console.log('\nDone!');
  } catch (error) {
    console.error('Error in main process:', error);
  } finally {
    // Only exit if run directly (not imported)
    if (import.meta.url === `file://${process.argv[1]}`) {
      process.exit(0);
    }
  }
}

// Only run as script if directly executed (not imported)
if (import.meta.url === `file://${process.argv[1]}`) {
  // Add a slight delay before running
  setTimeout(() => {
    main();
  }, 500);
}

// Export functions for use by other modules
export { generateTestData, syncToSupabase, checkRecordCounts };