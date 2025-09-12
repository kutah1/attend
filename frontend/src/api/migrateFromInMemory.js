// migrateFromInMemory.js
// Tool to migrate from in-memory data to split PII/non-PII storage

import { students, attendanceRecords, classes, sessions } from '../api/originalData';
import { splitStudentData } from '../api/validators';
import { saveBatchPII } from '../api/localPIIStore';
import { saveStudentCore, saveAttendanceRecord, saveClasses, saveSessions } from '../api/supabase';

/**
 * Migrates students from in-memory array to split storage model
 * @param {Array} studentArray - Array of student objects (default: from originalData)
 * @returns {Promise<Object>} Migration stats
 */
export const migrateStudents = async (studentArray = students) => {
  try {
    // Split students into core and PII data
    const studentCores = [];
    const piiDataMap = {};
    
    studentArray.forEach(student => {
      const { core, pii } = splitStudentData(student);
      studentCores.push(core);
      piiDataMap[student.id] = pii;
    });
    
    // Save core data to Supabase
    const { error: coreError } = await saveStudentCore(studentCores);
    if (coreError) throw new Error(`Failed to save student cores: ${coreError.message}`);
    
    // Save PII data to local encrypted storage
    await saveBatchPII(piiDataMap);
    
    return {
      success: true,
      migrated: studentArray.length,
      cores: studentCores.length,
      pii: Object.keys(piiDataMap).length
    };
  } catch (error) {
    console.error('Error during student migration:', error);
    return {
      success: false,
      error: error.message,
      migrated: 0
    };
  }
};

/**
 * Migrates attendance records from in-memory array to Supabase
 * @param {Array} recordsArray - Array of attendance records (default: from originalData)
 * @returns {Promise<Object>} Migration stats
 */
export const migrateAttendanceRecords = async (recordsArray = attendanceRecords) => {
  try {
    // Sanitize any potential PII in notes before storing in cloud
    const sanitizedRecords = recordsArray.map(record => ({
      ...record,
      notes: record.notes ? record.notes.replace(/\b([A-Z][a-z]+)\s+([A-Z][a-z]+)\b/g, '[NAME REDACTED]') : ''
    }));
    
    // Save records to Supabase
    const { error } = await saveAttendanceRecord(sanitizedRecords);
    if (error) throw new Error(`Failed to save attendance records: ${error.message}`);
    
    return {
      success: true,
      migrated: sanitizedRecords.length
    };
  } catch (error) {
    console.error('Error during attendance records migration:', error);
    return {
      success: false,
      error: error.message,
      migrated: 0
    };
  }
};

/**
 * Migrates classes from in-memory array to Supabase
 * @param {Array} classesArray - Array of class objects (default: from originalData)
 * @returns {Promise<Object>} Migration stats
 */
export const migrateClasses = async (classesArray = classes) => {
  try {
    const { error } = await saveClasses(classesArray);
    if (error) throw new Error(`Failed to save classes: ${error.message}`);
    
    return {
      success: true,
      migrated: classesArray.length
    };
  } catch (error) {
    console.error('Error during classes migration:', error);
    return {
      success: false,
      error: error.message,
      migrated: 0
    };
  }
};

/**
 * Migrates sessions from in-memory array to Supabase
 * @param {Array} sessionsArray - Array of session objects (default: from originalData)
 * @returns {Promise<Object>} Migration stats
 */
export const migrateSessions = async (sessionsArray = sessions) => {
  try {
    const { error } = await saveSessions(sessionsArray);
    if (error) throw new Error(`Failed to save sessions: ${error.message}`);
    
    return {
      success: true,
      migrated: sessionsArray.length
    };
  } catch (error) {
    console.error('Error during sessions migration:', error);
    return {
      success: false,
      error: error.message,
      migrated: 0
    };
  }
};

/**
 * Migrates all data from in-memory arrays to split storage
 * @param {Object} options - Migration options
 * @returns {Promise<Object>} Migration stats
 */
export const migrateAllData = async (options = {}) => {
  try {
    // Set up encryption key before migration (must be called by parent)
    // await initSchoolKey('school123', 'securepassword');
    
    // Migrate each data type
    const studentStats = await migrateStudents();
    const attendanceStats = await migrateAttendanceRecords();
    const classesStats = await migrateClasses();
    const sessionsStats = await migrateSessions();
    
    return {
      success: studentStats.success && attendanceStats.success && 
               classesStats.success && sessionsStats.success,
      students: studentStats,
      attendance: attendanceStats,
      classes: classesStats,
      sessions: sessionsStats
    };
  } catch (error) {
    console.error('Error during full data migration:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

export default {
  migrateStudents,
  migrateAttendanceRecords,
  migrateClasses,
  migrateSessions,
  migrateAllData
};
