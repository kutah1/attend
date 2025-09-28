/**
 * Local Attendance Service
 * 
 * Provides methods for working with attendance records in the local IndexedDB
 * Supports offline-first approach where attendance is stored locally first
 * and synced to server when connection is available
 */

import dbService, { STORES } from './dbService';

import { toast } from 'sonner';

const localAttendanceService = {
  /**
   * Mark attendance locally first, then attempt to sync with server
   * @param {Object} attendanceData - Attendance data
   * @returns {Promise<Object>} Attendance record
   */
  markAttendance: async (attendanceData) => {
    try {
      // Add required fields for local storage
      const record = {
        ...attendanceData,
        local_id: `${attendanceData.student_code}-${attendanceData.date}`,
        local_created_at: new Date().toISOString(),
        local_updated_at: new Date().toISOString(), // Add local_updated_at here
        synced: false
      };
      
      // Store locally
      const id = await dbService.add(STORES.ATTENDANCE, record);
      
      return { ...record, id };
    } catch (error) {
      console.error('Error marking attendance locally:', error);
      toast.error('Failed to save attendance. Please try again.');
      throw error;
    }
  },

  /**
   * Mark bulk attendance locally first, then attempt to sync with server
   * @param {Array} attendanceRecords - Array of student attendance records
   * @param {string} teacherCode - Teacher code
   * @param {string} date - Date in YYYY-MM-DD format
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of attendance records
   */
  markBulkAttendance: async (attendanceRecords, teacherCode, date, schoolId) => {
    try {
      // Store records locally
      const savedRecords = [];
      
      for (const record of attendanceRecords) {
        const localRecord = {
          ...record,
          teacher_code: teacherCode,
          date,
          school_id: schoolId,
          local_id: `${record.student_code}-${date}`,
          local_created_at: new Date().toISOString(),
          local_updated_at: new Date().toISOString(), // Add local_updated_at here
          synced: false
        };
        
        const id = await dbService.add(STORES.ATTENDANCE, localRecord);
        savedRecords.push({ ...localRecord, id });
      }
      
      return savedRecords;
    } catch (error) {
      console.error('Error marking bulk attendance locally:', error);
      toast.error('Failed to save attendance. Please try again.');
      throw error;
    }
  },

  /**
   * Get attendance records for a class on a specific date
   * Tries server first, falls back to local if offline
   * @param {string} classId - Class ID
   * @param {string} date - Date in YYYY-MM-DD format
   * @returns {Promise<Array>} Array of attendance records
   */
  getClassAttendance: async (classId, date) => {
    try {
      // Get from local IndexedDB
      const localRecords = await dbService.queryByIndex(
        STORES.ATTENDANCE, 
        'class_id', 
        classId
      );
      
      // Filter by date
      return localRecords.filter(record => record.date === date);
    } catch (error) {
      console.error('Error getting class attendance:', error);
      toast.error('Failed to load attendance data.');
      throw error;
    }
  },

  /**
   * Get attendance records for a student
   * @param {string} studentId - Student ID
   * @param {Object} options - Optional filters
   * @returns {Promise<Array>} Array of attendance records
   */
  getStudentAttendance: async (studentId, options = {}) => {
    try {
      // First try to get student code from local DB
      const student = await dbService.getById(STORES.STUDENTS, studentId);
      
      if (!student) {
        throw new Error(`Student with ID ${studentId} not found`);
      }
      
      // Get from local IndexedDB
      const localRecords = await dbService.queryByIndex(
        STORES.ATTENDANCE, 
        'student_code', 
        student.student_code
      );
      
      // Apply filters
      let filteredRecords = localRecords;
      
      if (options.from) {
        filteredRecords = filteredRecords.filter(
          record => record.date >= options.from
        );
      }
      
      if (options.to) {
        filteredRecords = filteredRecords.filter(
          record => record.date <= options.to
        );
      }
      
      return filteredRecords;
    } catch (error) {
      console.error('Error getting student attendance:', error);
      toast.error('Failed to load attendance data.');
      throw error;
    }
  }
};

export default localAttendanceService;