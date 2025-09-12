// sync.js
// Safe cloud synchronization with Supabase
// Only syncs non-PII data

import { getSupabase, isSupabaseConfigured } from '../lib/supabase';
import { loadPII } from '../lib/localPIIStore';

/**
 * Sync student core data (non-PII) to Supabase
 * @returns {Promise<{success: boolean, count: number}>} Sync status
 */
export async function syncStudentsCore() {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured, skipping student sync');
    return { success: false, reason: 'not_configured' };
  }
  
  try {
    const supabase = getSupabase();
    
    // Load PII data to extract safe core data
    const studentsPII = await loadPII('students_pii') || [];
    
    if (studentsPII.length === 0) {
      return { success: true, count: 0 };
    }
    
    // Extract only the safe core data for sync
    const studentsCore = studentsPII.map(student => ({
      id: student.student_id,
      student_code: student.student_code,
      class_ids: student.class_ids,
      enrollment_status: 'active'
    }));
    
    // Sync to Supabase
    const { error } = await supabase
      .from('students_core')
      .upsert(studentsCore, { onConflict: 'id' });
    
    if (error) {
      console.error('Failed to sync students to Supabase:', error);
      return { success: false, reason: 'api_error', error: error.message };
    }
    
    return { success: true, count: studentsCore.length };
  } catch (error) {
    console.error('Error during student sync:', error);
    return { success: false, reason: 'exception', error: error.message };
  }
}

/**
 * Sync attendance records to Supabase
 * @returns {Promise<{success: boolean, count: number}>} Sync status
 */
export async function syncAttendanceRecords() {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured, skipping attendance sync');
    return { success: false, reason: 'not_configured' };
  }
  
  try {
    const supabase = getSupabase();
    
    // Load local attendance records
    const attendance = await loadPII('attendance_local') || [];
    
    if (attendance.length === 0) {
      return { success: true, count: 0 };
    }
    
    // Ensure we only sync the safe fields
    const safeAttendance = attendance.map(record => ({
      id: record.id,
      student_id: record.student_id,
      class_id: record.class_id,
      date: record.date,
      session: record.session,
      status: record.status,
      notes: record.notes || '',
      marked_by: record.marked_by || null,
      timestamp: record.timestamp
    }));
    
    // Sync to Supabase
    const { error } = await supabase
      .from('attendance_records')
      .upsert(safeAttendance, { onConflict: 'id' });
    
    if (error) {
      console.error('Failed to sync attendance to Supabase:', error);
      return { success: false, reason: 'api_error', error: error.message };
    }
    
    return { success: true, count: safeAttendance.length };
  } catch (error) {
    console.error('Error during attendance sync:', error);
    return { success: false, reason: 'exception', error: error.message };
  }
}

/**
 * Get attendance records from Supabase with filters
 * @param {object} filters - Query filters
 * @returns {Promise<Array>} Retrieved attendance records
 */
export async function fetchAttendanceFromCloud(filters = {}) {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured, cannot fetch attendance');
    return [];
  }
  
  try {
    const supabase = getSupabase();
    let query = supabase.from('attendance_records').select('*');
    
    // Apply filters
    if (filters.classId) {
      query = query.eq('class_id', filters.classId);
    }
    
    if (filters.date) {
      query = query.eq('date', filters.date);
    }
    
    if (filters.dateFrom) {
      query = query.gte('date', filters.dateFrom);
    }
    
    if (filters.dateTo) {
      query = query.lte('date', filters.dateTo);
    }
    
    if (filters.session) {
      query = query.eq('session', filters.session);
    }
    
    if (filters.limit) {
      query = query.limit(filters.limit);
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error('Failed to fetch attendance from Supabase:', error);
      return [];
    }
    
    return data || [];
  } catch (error) {
    console.error('Error fetching attendance from cloud:', error);
    return [];
  }
}

/**
 * Perform a full sync in both directions
 * @returns {Promise<{success: boolean, students: object, attendance: object}>} Sync results
 */
export async function performFullSync() {
  const studentsResult = await syncStudentsCore();
  const attendanceResult = await syncAttendanceRecords();
  
  return {
    success: studentsResult.success && attendanceResult.success,
    students: studentsResult,
    attendance: attendanceResult
  };
}
