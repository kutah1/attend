/**
 * Local Teacher Service
 *
 * Provides methods for working with teachers in the local IndexedDB
 * Supports offline-first approach where teacher data is stored locally
 * and synced to server when connection is available
 */

import dbService, { STORES } from './dbService';

import { toast } from 'sonner';

const localTeacherService = {
  /**
   * Get teachers for a school, with offline support
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of teachers
   */
  getAllTeachers: async (schoolId) => {
    try {
      // Get from local IndexedDB
      const localTeachers = await dbService.queryByIndex(
        STORES.TEACHERS, 
        'school_id', 
        schoolId
      );
      
      return localTeachers;
    } catch (error) {
      console.error('Error getting all teachers locally:', error);
      toast.error('Failed to load teachers.');
      throw error;
    }
  },

  /**
   * Register a new teacher locally first, then attempt to sync with server
   * @param {Object} teacherData - Teacher data
   * @returns {Promise<Object>} Registered teacher
   */
  registerTeacher: async (teacherData) => {
    try {
      // Add locally first
      const localTeacher = {
        ...teacherData,
        local_created_at: new Date().toISOString(),
        synced: false
      };
      
      const id = await dbService.add(STORES.TEACHERS, localTeacher);
      
      return { ...localTeacher, id };
    } catch (error) {
      console.error('Error registering teacher locally:', error);
      toast.error('Failed to register teacher. Please try again.');
      throw error;
    }
  },

  /**
   * Approve a teacher locally first, then attempt to sync with server
   * @param {string} teacherId - Teacher ID to approve
   * @returns {Promise<Object>} Approved teacher
   */
  approveTeacher: async (teacherId) => {
    try {
      // Get current teacher data
      const currentTeacher = await dbService.getById(STORES.TEACHERS, teacherId);
      
      if (!currentTeacher) {
        throw new Error(`Teacher with ID ${teacherId} not found`);
      }
      
      // Update locally
      const updatedTeacher = {
        ...currentTeacher,
        approved: true,
        local_updated_at: new Date().toISOString(),
        synced: false
      };
      
      await dbService.put(STORES.TEACHERS, updatedTeacher);
      
      return updatedTeacher;
    } catch (error) {
      console.error('Error approving teacher locally:', error);
      toast.error('Failed to approve teacher. Please try again.');
      throw error;
    }
  },

  /**
   * Update a teacher's profile locally first, then attempt to sync with server
   * @param {string} teacherId - Teacher ID
   * @param {Object} profileData - Updated profile data
   * @returns {Promise<Object>} Updated teacher profile
   */
  updateProfile: async (teacherId, profileData) => {
    try {
      // Get current teacher data
      const currentTeacher = await dbService.getById(STORES.TEACHERS, teacherId);
      
      if (!currentTeacher) {
        throw new Error(`Teacher with ID ${teacherId} not found`);
      }
      
      // Update locally
      const updatedTeacher = {
        ...currentTeacher,
        ...profileData,
        local_updated_at: new Date().toISOString(),
        synced: false
      };
      
      await dbService.put(STORES.TEACHERS, updatedTeacher);
      
      return updatedTeacher;
    } catch (error) {
      console.error('Error updating teacher profile locally:', error);
      toast.error('Failed to update profile. Please try again.');
      throw error;
    }
  },

  /**
   * Delete a teacher locally first, then attempt to sync with server
   * @param {string} teacherId - Teacher ID to delete
   * @returns {Promise<void>}
   */
  deleteTeacher: async (teacherId) => {
    try {
      // Delete locally first
      await dbService.delete(STORES.TEACHERS, teacherId);
    } catch (error) {
      console.error('Error deleting teacher locally:', error);
      toast.error('Failed to delete teacher. Please try again.');
      throw error;
    }
  }
};

export default localTeacherService;