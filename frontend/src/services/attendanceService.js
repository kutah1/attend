/**
 * Attendance Service
 * 
 * Handles all API interactions for attendance records
 */

import apiClient from './apiClient';

const attendanceService = {
  /**
   * Mark attendance for a single student
   * @param {Object} attendanceData - Attendance data
   * @param {string} attendanceData.student_code - Student code
   * @param {string} attendanceData.teacher_code - Teacher code
   * @param {string} attendanceData.date - Date in YYYY-MM-DD format
   * @param {string} attendanceData.status - Status (present, absent, late)
   * @returns {Promise<Object>} Attendance record
   */
  markAttendance: async (attendanceData) => {
    try {
      const response = await apiClient.post('/attendance/mark', attendanceData);
      return response.data;
    } catch (error) {
      console.error('Error marking attendance:', error);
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
  markBulkAttendance: async (records, teacher_code, date, school_id, class_id) => {
    try {
      const response = await apiClient.post('/attendance/mark/bulk', {
        records,
        date,
        class_id,
        school_id, // Added school_id to request
        teacher_code, // Added teacher_code to request
        local_updated_at: new Date().toISOString()
      });
      return response.data;
    } catch (error) {
      console.error('Error marking bulk attendance:', error);
      throw error;
    }
  },

  /**
   * Get attendance records for a class on a specific date
   * @param {string} classId - Class ID
   * @param {string} date - Date in YYYY-MM-DD format
   * @returns {Promise<Array>} Array of attendance records
   */
  getClassAttendance: async (classId, date) => {
    try {
      const response = await apiClient.get(`/attendance?class_id=${classId}&date=${date}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching attendance for class ${classId} on ${date}:`, error);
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
  getStudentAttendance: async (studentId, options = {}) => {
    try {
      let url = `/attendance?student_id=${studentId}`;
      
      if (options.from) {
        url += `&from=${options.from}`;
      }
      
      if (options.to) {
        url += `&to=${options.to}`;
      }
      
      const response = await apiClient.get(url);
      return response.data;
    } catch (error) {
      console.error(`Error fetching attendance for student ${studentId}:`, error);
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