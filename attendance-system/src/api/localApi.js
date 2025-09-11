// localApi.js
// Local-first API implementation that keeps PII data encrypted locally
// and only syncs safe, non-identifying data to the cloud

import { v4 as uuid } from 'uuid';
import { loadPII, savePII } from '../lib/localPIIStore';
import { validateAttendancePayload, sanitizeNote } from '../lib/validators';
import classesData from '../data/classes.json';
import sessionsData from '../data/sessions.json';

// In-memory caches for better performance (non-persistent)
let classesCache = [...classesData];
let sessionsCache = [...sessionsData];
let attendanceCache = [];

/**
 * Initialize the local API with any data
 * @returns {Promise<void>}
 */
export async function initLocalApi() {
  // Load attendance from local storage
  try {
    const storedAttendance = await loadPII('attendance_local');
    attendanceCache = storedAttendance || [];
  } catch (error) {
    console.warn('Failed to load local attendance data:', error);
    attendanceCache = [];
  }
}

/**
 * Get all students with their class assignments
 * @returns {Promise<Array>} Students with class information
 */
export async function getStudentsLocal() {
  try {
    const studentsPII = await loadPII('students_pii') || [];
    
    // Resolve class information for each student
    return studentsPII.map(student => {
      // Get class details for each assigned class
      const studentClasses = student.class_ids.map(classId => {
        return classesCache.find(c => c.id === classId) || { id: classId, name: 'Unknown' };
      });
      
      // Return student with resolved class info (but keep PII local)
      return {
        id: student.student_id,
        studentId: student.student_code,
        name: `${student.first_name} ${student.last_name}`.trim(),
        grade: student.grade || '',
        gender: student.gender || '',
        classes: studentClasses
      };
    });
  } catch (error) {
    console.error('Failed to get students:', error);
    return [];
  }
}

/**
 * Get students filtered by class
 * @param {string} classId - Class ID to filter by
 * @returns {Promise<Array>} Students in the specified class
 */
export async function getStudentsByClassLocal(classId) {
  try {
    if (!classId) return [];
    
    const allStudents = await getStudentsLocal();
    return allStudents.filter(student => {
      return student.classes.some(cls => cls.id === classId);
    });
  } catch (error) {
    console.error(`Failed to get students for class ${classId}:`, error);
    return [];
  }
}

/**
 * Get all classes (non-PII data)
 * @returns {Promise<Array>} All classes
 */
export async function getClassesLocal() {
  return [...classesCache];
}

/**
 * Get all active sessions (non-PII data)
 * @returns {Promise<Array>} Active sessions
 */
export async function getSessionsLocal() {
  return sessionsCache.filter(session => session.isActive);
}

/**
 * Add a new student (PII stored locally, only safe data for cloud sync)
 * @param {object} studentData - Student data to add
 * @returns {Promise<object>} The added student with split PII/core data
 */
export async function addStudentLocal(studentData) {
  try {
    // Load existing students
    const studentsPII = await loadPII('students_pii') || [];
    
    // Check for duplicate student code
    if (studentsPII.some(s => s.student_code === studentData.studentId)) {
      throw new Error(`Student with ID ${studentData.studentId} already exists`);
    }
    
    // Generate a new UUID
    const newId = uuid();
    
    // Split name into parts
    const nameParts = studentData.name.trim().split(/\s+/);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
    
    // Resolve class IDs
    const classIds = Array.isArray(studentData.classIds) ? studentData.classIds : [];
    
    // Create PII record (for local storage only)
    const newStudentPII = {
      student_id: newId,
      student_code: studentData.studentId,
      first_name: firstName,
      last_name: lastName,
      grade: studentData.grade || '',
      gender: studentData.gender || '',
      class_ids: classIds
    };
    
    // Create core record (safe for cloud sync)
    const newStudentCore = {
      id: newId,
      student_code: studentData.studentId,
      class_ids: classIds,
      enrollment_status: 'active'
    };
    
    // Save to local storage
    studentsPII.push(newStudentPII);
    await savePII('students_pii', studentsPII);
    
    // Return both versions
    return {
      // For UI display
      student: {
        id: newId,
        studentId: studentData.studentId,
        name: `${firstName} ${lastName}`.trim(),
        grade: studentData.grade || '',
        gender: studentData.gender || '',
        classes: classIds.map(id => classesCache.find(c => c.id === id) || { id, name: 'Unknown' })
      },
      // For cloud sync
      cloudSafe: newStudentCore
    };
  } catch (error) {
    console.error('Failed to add student:', error);
    throw error;
  }
}

/**
 * Update an existing student
 * @param {string} studentId - UUID of student to update
 * @param {object} updates - Fields to update
 * @returns {Promise<object>} Updated student data
 */
export async function updateStudentLocal(studentId, updates) {
  try {
    // Load existing students
    const studentsPII = await loadPII('students_pii') || [];
    
    // Find the student to update
    const index = studentsPII.findIndex(s => s.student_id === studentId);
    if (index === -1) {
      throw new Error('Student not found');
    }
    
    // Handle name updates
    let firstName = studentsPII[index].first_name;
    let lastName = studentsPII[index].last_name;
    
    if (updates.name) {
      const nameParts = updates.name.trim().split(/\s+/);
      firstName = nameParts[0] || firstName;
      lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : lastName;
    }
    
    // Handle class ID updates
    const classIds = Array.isArray(updates.classIds) 
      ? updates.classIds 
      : studentsPII[index].class_ids;
    
    // Create updated PII record
    const updatedPII = {
      ...studentsPII[index],
      student_code: updates.studentId || studentsPII[index].student_code,
      first_name: firstName,
      last_name: lastName,
      grade: updates.grade || studentsPII[index].grade,
      gender: updates.gender || studentsPII[index].gender,
      class_ids: classIds
    };
    
    // Create updated core record (safe for cloud)
    const updatedCore = {
      id: studentId,
      student_code: updatedPII.student_code,
      class_ids: classIds,
      enrollment_status: 'active'
    };
    
    // Save to local storage
    studentsPII[index] = updatedPII;
    await savePII('students_pii', studentsPII);
    
    // Return both versions
    return {
      // For UI display
      student: {
        id: studentId,
        studentId: updatedPII.student_code,
        name: `${firstName} ${lastName}`.trim(),
        grade: updatedPII.grade || '',
        gender: updatedPII.gender || '',
        classes: classIds.map(id => classesCache.find(c => c.id === id) || { id, name: 'Unknown' })
      },
      // For cloud sync
      cloudSafe: updatedCore
    };
  } catch (error) {
    console.error('Failed to update student:', error);
    throw error;
  }
}

/**
 * Delete a student
 * @param {string} studentId - UUID of student to delete
 * @returns {Promise<{success: boolean}>} Status of deletion
 */
export async function deleteStudentLocal(studentId) {
  try {
    // Load existing students
    const studentsPII = await loadPII('students_pii') || [];
    
    // Filter out the student to delete
    const filteredStudents = studentsPII.filter(s => s.student_id !== studentId);
    
    if (filteredStudents.length === studentsPII.length) {
      throw new Error('Student not found');
    }
    
    // Update PII storage
    await savePII('students_pii', filteredStudents);
    
    // Remove student's attendance records
    const filteredAttendance = attendanceCache.filter(a => a.student_id !== studentId);
    attendanceCache = filteredAttendance;
    await savePII('attendance_local', filteredAttendance);
    
    return { success: true, deletedId: studentId };
  } catch (error) {
    console.error('Failed to delete student:', error);
    throw error;
  }
}

/**
 * Get attendance records with optional filtering
 * @param {object} filters - Optional filters to apply
 * @returns {Promise<Array>} Filtered attendance records
 */
export async function getAttendanceLocal(filters = {}) {
  try {
    let records = [...attendanceCache];
    
    // Apply filters
    if (filters.classId) {
      records = records.filter(r => r.class_id === filters.classId);
    }
    
    if (filters.date) {
      records = records.filter(r => r.date === filters.date);
    }
    
    if (filters.dateFrom) {
      records = records.filter(r => r.date >= filters.dateFrom);
    }
    
    if (filters.dateTo) {
      records = records.filter(r => r.date <= filters.dateTo);
    }
    
    if (filters.session) {
      records = records.filter(r => r.session === filters.session);
    }
    
    // Resolve student names for UI display only (names never leave the device)
    const studentsPII = await loadPII('students_pii') || [];
    
    return records.map(record => {
      const student = studentsPII.find(s => s.student_id === record.student_id);
      const studentName = student 
        ? `${student.first_name} ${student.last_name}`.trim() 
        : 'Unknown';
      
      return {
        ...record,
        studentName // For UI display only, never synced to cloud
      };
    });
  } catch (error) {
    console.error('Failed to get attendance records:', error);
    return [];
  }
}

/**
 * Add or update attendance records
 * @param {Array} recordsToUpsert - Records to add or update
 * @returns {Promise<{success: boolean, records: Array}>} Status and processed records
 */
export async function upsertAttendanceLocal(recordsToUpsert) {
  try {
    const processedRecords = [];
    
    for (const record of recordsToUpsert) {
      // Validate and sanitize record
      try {
        // Handle notes with PII protection
        if (record.notes) {
          record.notes = sanitizeNote(record.notes);
        }
        
        // Prepare record with consistent fields
        const safeRecord = {
          student_id: record.student_id,
          class_id: record.class_id,
          date: record.date,
          session: record.session,
          status: record.status,
          notes: record.notes || '',
          marked_by: record.marked_by || null,
          timestamp: new Date().toISOString()
        };
        
        // Validate the record
        validateAttendancePayload(safeRecord);
        
        // Check if this record already exists
        const existingIndex = attendanceCache.findIndex(r => 
          r.student_id === safeRecord.student_id && 
          r.class_id === safeRecord.class_id &&
          r.date === safeRecord.date &&
          r.session === safeRecord.session
        );
        
        if (existingIndex !== -1) {
          // Update existing record
          attendanceCache[existingIndex] = {
            ...attendanceCache[existingIndex],
            ...safeRecord
          };
          processedRecords.push(attendanceCache[existingIndex]);
        } else {
          // Create new record with UUID
          const newRecord = {
            id: uuid(),
            ...safeRecord
          };
          attendanceCache.push(newRecord);
          processedRecords.push(newRecord);
        }
      } catch (error) {
        console.warn(`Skipping invalid attendance record:`, error.message);
      }
    }
    
    // Save updated attendance to local storage
    await savePII('attendance_local', attendanceCache);
    
    return { 
      success: true, 
      records: processedRecords 
    };
  } catch (error) {
    console.error('Failed to update attendance records:', error);
    throw error;
  }
}

/**
 * Get report data for attendance analysis
 * @param {object} filters - Report filters
 * @returns {Promise<object>} Report data
 */
export async function getReportDataLocal(filters = {}) {
  try {
    // Get relevant attendance records
    let records = [...attendanceCache];
    
    if (filters.classId && filters.classId !== 'all') {
      records = records.filter(r => r.class_id === filters.classId);
    }
    
    if (filters.dateFrom) {
      records = records.filter(r => r.date >= filters.dateFrom);
    }
    
    if (filters.dateTo) {
      records = records.filter(r => r.date <= filters.dateTo);
    }
    
    // Calculate daily statistics
    const dailyStats = {};
    records.forEach(rec => {
      if (!dailyStats[rec.date]) {
        dailyStats[rec.date] = { date: rec.date, present: 0, absent: 0, late: 0, excused: 0 };
      }
      dailyStats[rec.date][rec.status]++;
    });
    
    // Calculate student statistics
    const studentStats = {};
    records.forEach(rec => {
      if (!studentStats[rec.student_id]) {
        studentStats[rec.student_id] = { 
          student_id: rec.student_id,
          present: 0, 
          absent: 0, 
          late: 0, 
          excused: 0,
          total: 0 
        };
      }
      studentStats[rec.student_id][rec.status]++;
      studentStats[rec.student_id].total++;
    });
    
    // Resolve student names from local PII store
    const studentsPII = await loadPII('students_pii') || [];
    const studentSummary = Object.values(studentStats).map(stat => {
      const student = studentsPII.find(s => s.student_id === stat.student_id);
      const name = student 
        ? `${student.first_name} ${student.last_name}`.trim() 
        : 'Unknown';
      
      const rate = stat.total > 0 
        ? Math.round((stat.present / stat.total) * 100 * 10) / 10 
        : 0;
      
      return { ...stat, name, rate };
    }).sort((a, b) => b.rate - a.rate);
    
    return {
      dailyTrends: Object.values(dailyStats).sort((a, b) => 
        new Date(a.date) - new Date(b.date)
      ),
      studentSummary
    };
  } catch (error) {
    console.error('Failed to generate report data:', error);
    return { dailyTrends: [], studentSummary: [] };
  }
}
