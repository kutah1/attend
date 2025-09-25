/**
 * Local Attendance Service
 * 
 * Provides methods for working with attendance records in the local IndexedDB
 * Supports offline-first approach where attendance is stored locally first
 * and synced to server when connection is available
 */

import dbService, { STORES } from './dbService';
import attendanceService from './attendanceService';
import { toast } from 'react-toastify';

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
        synced: false
      };
      
      // Store locally
      const id = await dbService.add(STORES.ATTENDANCE, record);
      
      // Try to sync with server if online
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverResponse = await attendanceService.markAttendance(attendanceData);
          
          // Update local record with server data and mark as synced
          const updatedRecord = {
            ...record,
            ...serverResponse,
            synced: true
          };
          
          await dbService.put(STORES.ATTENDANCE, updatedRecord, false);
          return updatedRecord;
        }
      } catch (syncError) {
        console.log('Failed to sync attendance with server. Will sync later.', syncError);
        // We don't throw here since the local storage was successful
      }
      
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
          synced: false
        };
        
        const id = await dbService.add(STORES.ATTENDANCE, localRecord);
        savedRecords.push({ ...localRecord, id });
      }
      
      // Try to sync with server if online
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverResponse = await attendanceService.markBulkAttendance(
            attendanceRecords,
            teacherCode,
            date,
            schoolId
          );
          
          // Update local records with server data
          for (const serverRecord of serverResponse) {
            const matchingLocal = savedRecords.find(
              r => r.student_code === serverRecord.student_code && r.date === serverRecord.date
            );
            
            if (matchingLocal) {
              await dbService.put(
                STORES.ATTENDANCE, 
                {
                  ...matchingLocal,
                  ...serverRecord,
                  synced: true
                }, 
                false
              );
            }
          }
        }
      } catch (syncError) {
        console.log('Failed to sync bulk attendance with server. Will sync later.', syncError);
        // We don't throw here since the local storage was successful
        toast.warning('Saved attendance locally. Will sync when connected.');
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
      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverRecords = await attendanceService.getClassAttendance(classId, date);
          
          // Update local cache with server data
          for (const record of serverRecords) {
            const localRecord = await dbService.queryByIndex(
              STORES.ATTENDANCE, 
              'composite', 
              [record.student_code, record.date]
            );
            
            if (localRecord.length === 0) {
              // Record doesn't exist locally, add it
              await dbService.add(
                STORES.ATTENDANCE,
                {
                  ...record,
                  class_id: classId,
                  synced: true
                },
                false
              );
            } else {
              // Update existing record
              await dbService.put(
                STORES.ATTENDANCE,
                {
                  ...localRecord[0],
                  ...record,
                  class_id: classId,
                  synced: true
                },
                false
              );
            }
          }
          
          return serverRecords;
        }
      } catch (serverError) {
        console.log('Failed to fetch attendance from server. Using local data.', serverError);
        // Fall back to local data
      }
      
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
      
      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverRecords = await attendanceService.getStudentAttendance(studentId, options);
          
          // Update local cache with server data
          for (const record of serverRecords) {
            const localRecord = await dbService.queryByIndex(
              STORES.ATTENDANCE, 
              'composite', 
              [record.student_code, record.date]
            );
            
            if (localRecord.length === 0) {
              // Record doesn't exist locally, add it
              await dbService.add(
                STORES.ATTENDANCE,
                {
                  ...record,
                  synced: true
                },
                false
              );
            } else {
              // Update existing record
              await dbService.put(
                STORES.ATTENDANCE,
                {
                  ...localRecord[0],
                  ...record,
                  synced: true
                },
                false
              );
            }
          }
          
          return serverRecords;
        }
      } catch (serverError) {
        console.log('Failed to fetch student attendance from server. Using local data.', serverError);
        // Fall back to local data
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