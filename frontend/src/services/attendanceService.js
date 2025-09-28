/**
 * Attendance Service
 * 
 * Handles all API interactions for attendance records
 */

import apiClient from './apiClient';
import dbService, { STORES } from './dbService';

const attendanceService = {
  markAttendance: async (attendanceData) => {
    try {
      // Add to local IndexedDB
      const id = await dbService.add(STORES.ATTENDANCE, attendanceData);
      return { id, ...attendanceData }; // Return the added item with its local ID
    } catch (error) {
      console.error('Error marking attendance locally:', error);
      throw error;
    }
  },

  /**
   * Mark attendance in bulk for multiple students
   * @param {Array} attendanceRecords - Array of student attendance records
   * @param {string} teacherCode - Teacher code
   * @param {string} date - Date in YYYY-MM-DD format
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of attendance records
   */
  markBulkAttendance: async (attendanceRecords) => {
    try {
      const results = [];
      for (const record of attendanceRecords) {
        const id = await dbService.add(STORES.ATTENDANCE, record);
        results.push({ id, ...record, status: 'success' }); // Assuming local add is always success
      }
      return results;
    } catch (error) {
      console.error('Error marking bulk attendance locally:', error);
      throw error;
    }
  },

  /**
   * Get attendance records for a class on a specific date
   * @param {string} classId - Class ID
   * @param {string} date - Date in YYYY-MM-DD format
   * @returns {Promise<Array>} Array of attendance records
   */
  getAttendanceByDate: async (schoolId, classId, date) => {
    try {
      // Query local IndexedDB by date
      const attendanceRecords = await dbService.queryByIndex(STORES.ATTENDANCE, 'date', date);
      
      // Further filter by schoolId and classId if necessary, as IndexedDB index might not cover all
      return attendanceRecords.filter(record => 
        record.school_id === schoolId && record.class_id === classId
      );
    } catch (error) {
      console.error('Error fetching attendance by date from local DB:', error);
      throw error;
    }
  },

  /**
   * Get attendance records for a student
   * @param {string} studentId - Student ID
   * @param {Object} options - Optional filters
   * @param {string} options.from - Start date in YYYY-MM-DD format
   * @param {string} options.to - End date in YYYY-MM-DD format
   * @returns {Promise<Array>} Array of attendance records
   */
  getAttendanceByStudent: async (schoolId, studentCode) => {
    try {
      // Query local IndexedDB by student_code
      const attendanceRecords = await dbService.queryByIndex(STORES.ATTENDANCE, 'student_code', studentCode);
      
      // Further filter by schoolId if necessary
      return attendanceRecords.filter(record => record.school_id === schoolId);
    } catch (error) {
      console.error('Error fetching attendance by student from local DB:', error);
      throw error;
    }
  },

  /**
   * Get attendance statistics for a class
   * @param {string} classId - Class ID
   * @param {Object} options - Optional filters
   * @param {string} options.from - Start date in YYYY-MM-DD format
   * @param {string} options.to - End date in YYYY-MM-DD format
   * @returns {Promise<Object>} Class attendance stats
   */
  getClassAttendanceStats: async (classId, options = {}) => {
    try {
      let url = `/reports/class/${classId}`;
      
      const params = new URLSearchParams();
      if (options.from) params.append('from', options.from);
      if (options.to) params.append('to', options.to);
      
      if (params.toString()) {
        url += `?${params.toString()}`;
      }
      
      const response = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error(`Error fetching attendance stats for class ${classId}:`, error);
      throw error;
    }
  },

  /**
   * Get attendance report for a student
   * @param {string} studentId - Student ID
   * @returns {Promise<Object>} Student attendance report
   */
  getStudentReport: async (studentId) => {
    try {
      const response = await apiClient.get(`/reports/student/${studentId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching report for student ${studentId}:`, error);
      throw error;
    }
  }
};

export default attendanceService;