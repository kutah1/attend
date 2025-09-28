/**
 * Local Class Service
 * 
 * Provides methods for working with classes in the local IndexedDB
 * Supports offline-first approach where class data is stored locally
 * and synced to server when connection is available
 */

import dbService, { STORES } from './dbService';

import { toast } from 'sonner';

const localClassService = {
  /**
   * Get classes for a school, with offline support
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of classes
   */
  getClassesBySchool: async (schoolId) => {
    try {
      // Get from local IndexedDB
      const localClasses = await dbService.queryByIndex(
        STORES.CLASSES, 
        'school_id', 
        schoolId
      );
      
      return localClasses;
    } catch (error) {
      console.error('Error getting classes by school:', error);
      toast.error('Failed to load classes.');
      throw error;
    }
  },

  /**
   * Get a class by ID, with offline support
   * @param {string} classId - Class ID
   * @returns {Promise<Object>} Class data
   */
  getClassById: async (classId) => {
    try {
      // Get from local IndexedDB
      const localClass = await dbService.getById(STORES.CLASSES, classId);
      
      if (!localClass) {
        throw new Error(`Class with ID ${classId} not found locally`);
      }
      
      return localClass;
    } catch (error) {
      console.error('Error getting class by ID:', error);
      toast.error('Failed to load class details.');
      throw error;
    }
  },

  /**
   * Create a new class locally first, then attempt to sync with server
   * @param {Object} classData - Class data with school_id
   * @returns {Promise<Object>} Created class
   */
  createClass: async (classData) => {
    try {
      // Add locally first
      const localClass = {
        ...classData,
        local_created_at: new Date().toISOString(),
        synced: false
      };
      
      const id = await dbService.add(STORES.CLASSES, localClass);
      
      return { ...localClass, id };
    } catch (error) {
      console.error('Error creating class locally:', error);
      toast.error('Failed to create class. Please try again.');
      throw error;
    }
  },

  /**
   * Update a class locally first, then attempt to sync with server
   * @param {string} classId - Class ID
   * @param {Object} classData - Updated class data
   * @returns {Promise<Object>} Updated class
   */
  updateClass: async (classId, classData) => {
    try {
      // Get current class data
      const currentClass = await dbService.getById(STORES.CLASSES, classId);
      
      if (!currentClass) {
        throw new Error(`Class with ID ${classId} not found`);
      }
      
      // Update locally
      const updatedClass = {
        ...currentClass,
        ...classData,
        local_updated_at: new Date().toISOString(),
        synced: false
      };
      
      await dbService.put(STORES.CLASSES, updatedClass);
      
      return updatedClass;
    } catch (error) {
      console.error('Error updating class locally:', error);
      toast.error('Failed to update class. Please try again.');
      throw error;
    }
  },

  /**
   * Delete a class locally first, then attempt to sync with server
   * @param {string} classId - Class ID to delete
   * @returns {Promise<void>}
   */
  deleteClass: async (classId) => {
    try {
      // Delete locally first
      await dbService.delete(STORES.CLASSES, classId);
    } catch (error) {
      console.error('Error deleting class locally:', error);
      toast.error('Failed to delete class. Please try again.');
      throw error;
    }
  }
};

export default localClassService;