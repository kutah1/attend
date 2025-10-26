import { db } from '../db';

export const checkDatabaseState = async () => {
  try {
    // Check multiple conditions in order of setup flow:
    
    // 1. Check if there are any schools in the database
    const schoolCount = await db.schools.count();
    if (schoolCount === 0) {
      return 'empty';
    }

    // 2. Check if there is any admin (headteacher) in the database
    const adminCount = await db.teachers_local
      .where('role')
      .equals('headteacher')
      .and(teacher => !teacher.is_deleted && teacher.approved)
      .count();
    if (adminCount === 0) {
      return 'no-admin';
    }

    // 3. Check if there are any teachers
    const teacherCount = await db.teachers_local
      .where('role')
      .equals('teacher')
      .and(teacher => !teacher.is_deleted && teacher.approved)
      .count();
    if (teacherCount === 0) {
      return 'no-teachers';
    }

    // 4. Check if there are any classes
    const classCount = await db.classes
      .where('is_deleted')
      .equals(0)
      .count();
    if (classCount === 0) {
      return 'no-classes';
    }

    // 5. Check sync health
    const pendingSyncs = await db.sync_queue
      .where('retry_count')
      .above(5)
      .count();
    if (pendingSyncs > 10) {
      return 'sync-issues';
    }

    // Database has all required data and is healthy
    return 'populated';
  } catch (error) {
    console.error('Error checking database state:', error);
    return 'error';
  }
};

export const cleanExpiredRecords = async () => {
  try {
    const twoMonthsAgo = new Date();
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
    
    // Delete attendance records older than 2 months that haven't been accessed
    await db.attendance
      .where('local_updated_at')
      .below(twoMonthsAgo.toISOString())
      .delete();

    // Clean up attendance queue
    await db.attendance_queue_local
      .where('created_at')
      .below(twoMonthsAgo.toISOString())
      .and(record => record.is_synced)
      .delete();
      
  } catch (error) {
    console.error('Error cleaning expired records:', error);
  }
};