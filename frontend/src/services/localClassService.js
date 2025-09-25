/**
 * Local Class Service
 * 
 * Provides methods for working with classes in the local IndexedDB
 * Supports offline-first approach where class data is stored locally
 * and synced to server when connection is available
 */

import dbService, { STORES } from './dbService';
import classService from './classService';
import { toast } from 'react-toastify';

const localClassService = {
  /**
   * Get classes for a school, with offline support
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of classes
   */
  getClassesBySchool: async (schoolId) => {
    try {
      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverClasses = await classService.getClassesBySchool(schoolId);
          
          // Update local cache
          for (const cls of serverClasses) {
            // Check if class exists locally
            const localClass = await dbService.getById(STORES.CLASSES, cls.id);
            
            if (!localClass) {
              // Add to local DB
              await dbService.add(
                STORES.CLASSES, 
                {
                  ...cls,
                  synced: true
                }, 
                false
              );
            } else {
              // Update local record
              await dbService.put(
                STORES.CLASSES,
                {
                  ...localClass,
                  ...cls,
                  synced: true
                },
                false
              );
            }
          }
          
          return serverClasses;
        }
      } catch (serverError) {
        console.log('Failed to fetch classes from server. Using local data.', serverError);
        // Fall back to local cache
      }
      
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
      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverClass = await classService.getClassById(classId);
          
          // Update local cache
          const localClass = await dbService.getById(STORES.CLASSES, classId);
          
          if (!localClass) {
            // Add to local DB
            await dbService.add(
              STORES.CLASSES, 
              {
                ...serverClass,
                synced: true
              }, 
              false
            );
          } else {
            // Update local record
            await dbService.put(
              STORES.CLASSES,
              {
                ...localClass,
                ...serverClass,
                synced: true
              },
              false
            );
          }
          
          return serverClass;
        }
      } catch (serverError) {
        console.log(`Failed to fetch class ${classId} from server. Using local data.`, serverError);
        // Fall back to local cache
      }
      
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
      
      // Try to sync with server if online
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverClass = await classService.createClass(classData);
          
          // Update local record with server data
          await dbService.put(
            STORES.CLASSES,
            {
              ...localClass,
              ...serverClass,
              id: serverClass.id, // Use server-generated ID
              synced: true
            },
            false
          );
          
          // Delete the temporary local record
          await dbService.delete(STORES.CLASSES, id, false);
          
          return serverClass;
        }
      } catch (syncError) {
        console.log('Failed to sync new class with server. Will sync later.', syncError);
        toast.warning('Class saved locally. Will sync when connected.');
        // We don't throw here since local storage was successful
      }
      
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
      
      // Try to sync with server if online
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverClass = await classService.updateClass(classId, classData);
          
          // Update local record with server data
          await dbService.put(
            STORES.CLASSES,
            {
              ...updatedClass,
              ...serverClass,
              synced: true
            },
            false
          );
          
          return serverClass;
        }
      } catch (syncError) {
        console.log('Failed to sync updated class with server. Will sync later.', syncError);
        toast.warning('Class updated locally. Will sync when connected.');
        // We don't throw here since local storage was successful
      }
      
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
      
      // Try to sync with server if online
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          await classService.deleteClass(classId);
        } else {
          toast.warning('Class deleted locally. Will sync when connected.');
        }
      } catch (syncError) {
        console.log('Failed to sync class deletion with server. Will sync later.', syncError);
        toast.warning('Class deleted locally. Will sync when connected.');
        // We don't throw here since local deletion was successful
      }
    } catch (error) {
      console.error('Error deleting class locally:', error);
      toast.error('Failed to delete class. Please try again.');
      throw error;
    }
  }
};

export default localClassService;