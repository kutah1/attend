// migrateFromInMemory.js
// Migrate in-memory data to split local PII and cloud-safe storage model

import { v4 as uuid } from 'uuid';
import { savePII } from '../lib/localPIIStore';
import { getSupabase, isSupabaseConfigured } from '../lib/supabase';
import { validateAttendancePayload } from '../lib/validators';

/**
 * Migrate existing students array to the split PII/core model
 * @param {Array} students - Current students array
 * @param {Array} studentClasses - Current student-class relationships
 * @param {Array} attendanceRecords - Current attendance records
 * @returns {Promise<{migrated: boolean, counts: object}>} Migration results
 */
export async function migrateData(students, studentClasses, attendanceRecords) {
  // Create a map of old IDs to new UUIDs
  const idMap = new Map();
  
  // Split students into PII (local only) and core (cloud safe) data
  const studentsPII = [];
  const studentsCore = [];

  for (const student of students) {
    // Generate a new UUID for each student
    const newId = uuid();
    idMap.set(student.id, newId);
    
    // Get class assignments
    const classIds = studentClasses
      .filter(sc => sc.studentId === student.id)
      .map(sc => sc.classId);
    
    // Split name into first and last name
    const nameParts = student.name.trim().split(/\s+/);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
    
    // Create PII record (local only)
    studentsPII.push({
      student_id: newId,
      student_code: student.studentId,
      first_name: firstName,
      last_name: lastName,
      grade: student.grade,
      gender: student.gender || '',
      class_ids: classIds
    });
    
    // Create core record (safe for cloud)
    studentsCore.push({
      id: newId,
      student_code: student.studentId,
      class_ids: classIds,
      enrollment_status: 'active'
    });
  }
  
  // Transform attendance records to use new UUIDs
  const safeAttendance = [];
  
  for (const record of attendanceRecords) {
    try {
      // Map old student ID to new UUID
      const studentId = idMap.get(record.studentId);
      if (!studentId) continue; // Skip if student not found
      
      // Create safe attendance record
      const safeRecord = validateAttendancePayload({
        id: uuid(),
        student_id: studentId,
        class_id: record.classId,
        date: record.date,
        session: record.session,
        status: record.status,
        notes: record.notes || '',
        marked_by: null,
        timestamp: record.timestamp || new Date().toISOString()
      });
      
      safeAttendance.push(safeRecord);
    } catch (error) {
      console.warn(`Skipping invalid attendance record: ${error.message}`);
    }
  }
  
  // Save PII data locally (encrypted)
  await savePII('students_pii', studentsPII);
  
  // If Supabase is configured, upload safe data
  let syncStatus = { success: false, counts: { students: 0, attendance: 0 } };
  
  if (isSupabaseConfigured()) {
    const supabase = getSupabase();
    
    // Upload students_core
    const { error: studentsError } = await supabase
      .from('students_core')
      .upsert(studentsCore, { onConflict: 'id' });
      
    if (studentsError) {
      console.error('Error uploading students_core:', studentsError);
    } else {
      syncStatus.counts.students = studentsCore.length;
    }
    
    // Upload attendance records
    const { error: attendanceError } = await supabase
      .from('attendance_records')
      .upsert(safeAttendance, { onConflict: 'id' });
      
    if (attendanceError) {
      console.error('Error uploading attendance records:', attendanceError);
    } else {
      syncStatus.counts.attendance = safeAttendance.length;
      syncStatus.success = true;
    }
  }
  
  return { 
    migrated: true,
    counts: {
      studentsTotal: students.length,
      studentsProcessed: studentsPII.length,
      attendanceRecords: safeAttendance.length,
      cloudSynced: syncStatus
    }
  };
}
