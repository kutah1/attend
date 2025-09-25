/**
 * Local Student Service
 * 
 * Provides methods for working with students in the local IndexedDB
 * Supports offline-first approach where student data is stored locally
 * and synced to server when connection is available
 */

import dbService, { STORES } from './dbService';
import studentService from './studentService';
import { toast } from 'react-toastify';

const localStudentService = {
  /**
   * Get students for a class, with offline support
   * @param {string} classId - Class ID
   * @returns {Promise<Array>} Array of students
   */
  getStudentsByClass: async (classId) => {
    try {
      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverStudents = await studentService.getStudentsByClass(classId);
          
          // Update local cache
          for (const student of serverStudents) {
            // Check if student exists locally
            const localStudent = await dbService.getById(STORES.STUDENTS, student.id);
            
            if (!localStudent) {
              // Add to local DB
              await dbService.add(
                STORES.STUDENTS, 
                {
                  ...student,
                  synced: true
                }, 
                false
              );
            } else {
              // Update local record
              await dbService.put(
                STORES.STUDENTS,
                {
                  ...localStudent,
                  ...student,
                  synced: true
                },
                false
              );
            }
          }
          
          return serverStudents;
        }
      } catch (serverError) {
        console.log('Failed to fetch students from server. Using local data.', serverError);
        // Fall back to local cache
      }
      
      // Get from local IndexedDB
      const localStudents = await dbService.queryByIndex(
        STORES.STUDENTS, 
        'class_id', 
        classId
      );
      
      return localStudents;
    } catch (error) {
      console.error('Error getting students by class:', error);
      toast.error('Failed to load students.');
      throw error;
    }
  },

  /**
   * Get students for a school, with offline support
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of students
   */
  getStudentsBySchool: async (schoolId) => {
    try {
      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverStudents = await studentService.getStudentsBySchool(schoolId);
          
          // Update local cache
          for (const student of serverStudents) {
            // Check if student exists locally
            const localStudent = await dbService.getById(STORES.STUDENTS, student.id);
            
            if (!localStudent) {
              // Add to local DB
              await dbService.add(
                STORES.STUDENTS, 
                {
                  ...student,
                  synced: true
                }, 
                false
              );
            } else {
              // Update local record
              await dbService.put(
                STORES.STUDENTS,
                {
                  ...localStudent,
                  ...student,
                  synced: true
                },
                false
              );
            }
          }
          
          return serverStudents;
        }
      } catch (serverError) {
        console.log('Failed to fetch students from server. Using local data.', serverError);
        // Fall back to local cache
      }
      
      // Get from local IndexedDB
      const localStudents = await dbService.queryByIndex(
        STORES.STUDENTS, 
        'school_id', 
        schoolId
      );
      
      return localStudents;
    } catch (error) {
      console.error('Error getting students by school:', error);
      toast.error('Failed to load students.');
      throw error;
    }
  },

  /**
   * Get a student by ID, with offline support
   * @param {string} studentId - Student ID
   * @returns {Promise<Object>} Student data
   */
  getStudentById: async (studentId) => {
    try {
      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverStudent = await studentService.getStudentById(studentId);
          
          // Update local cache
          const localStudent = await dbService.getById(STORES.STUDENTS, studentId);
          
          if (!localStudent) {
            // Add to local DB
            await dbService.add(
              STORES.STUDENTS, 
              {
                ...serverStudent,
                synced: true
              }, 
              false
            );
          } else {
            // Update local record
            await dbService.put(
              STORES.STUDENTS,
              {
                ...localStudent,
                ...serverStudent,
                synced: true
              },
              false
            );
          }
          
          return serverStudent;
        }
      } catch (serverError) {
        console.log(`Failed to fetch student ${studentId} from server. Using local data.`, serverError);
        // Fall back to local cache
      }
      
      // Get from local IndexedDB
      const localStudent = await dbService.getById(STORES.STUDENTS, studentId);
      
      if (!localStudent) {
        throw new Error(`Student with ID ${studentId} not found locally`);
      }
      
      return localStudent;
    } catch (error) {
      console.error('Error getting student by ID:', error);
      toast.error('Failed to load student details.');
      throw error;
    }
  },

  /**
   * Add a new student locally first, then attempt to sync with server
   * @param {Object} studentData - Student data
   * @returns {Promise<Object>} Created student
   */
  addStudent: async (studentData) => {
    try {
      // Add locally first
      const localStudent = {
        ...studentData,
        local_created_at: new Date().toISOString(),
        synced: false
      };
      
      const id = await dbService.add(STORES.STUDENTS, localStudent);
      
      // Try to sync with server if online
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverStudent = await studentService.addStudent(studentData);
          
          // Update local record with server data
          await dbService.put(
            STORES.STUDENTS,
            {
              ...localStudent,
              ...serverStudent,
              id: serverStudent.id, // Use server-generated ID
              synced: true
            },
            false
          );
          
          // Delete the temporary local record
          await dbService.delete(STORES.STUDENTS, id, false);
          
          return serverStudent;
        }
      } catch (syncError) {
        console.log('Failed to sync new student with server. Will sync later.', syncError);
        toast.warning('Student saved locally. Will sync when connected.');
        // We don't throw here since local storage was successful
      }
      
      return { ...localStudent, id };
    } catch (error) {
      console.error('Error adding student locally:', error);
      toast.error('Failed to add student. Please try again.');
      throw error;
    }
  },

  /**
   * Update a student locally first, then attempt to sync with server
   * @param {string} studentId - Student ID
   * @param {Object} studentData - Updated student data
   * @returns {Promise<Object>} Updated student
   */
  updateStudent: async (studentId, studentData) => {
    try {
      // Get current student data
      const currentStudent = await dbService.getById(STORES.STUDENTS, studentId);
      
      if (!currentStudent) {
        throw new Error(`Student with ID ${studentId} not found`);
      }
      
      // Update locally
      const updatedStudent = {
        ...currentStudent,
        ...studentData,
        local_updated_at: new Date().toISOString(),
        synced: false
      };
      
      await dbService.put(STORES.STUDENTS, updatedStudent);
      
      // Try to sync with server if online
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverStudent = await studentService.updateStudent(studentId, studentData);
          
          // Update local record with server data
          await dbService.put(
            STORES.STUDENTS,
            {
              ...updatedStudent,
              ...serverStudent,
              synced: true
            },
            false
          );
          
          return serverStudent;
        }
      } catch (syncError) {
        console.log('Failed to sync updated student with server. Will sync later.', syncError);
        toast.warning('Student updated locally. Will sync when connected.');
        // We don't throw here since local storage was successful
      }
      
      return updatedStudent;
    } catch (error) {
      console.error('Error updating student locally:', error);
      toast.error('Failed to update student. Please try again.');
      throw error;
    }
  }
};

export default localStudentService;