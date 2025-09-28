/**
 * Local School Service
 *
 * Provides methods for working with schools in the local IndexedDB
 * Supports offline-first approach where school data is stored locally
 * and synced to server when connection is available
 */

import dbService, { STORES } from './dbService';

import { toast } from 'sonner';

const localSchoolService = {
  /**
   * Get all schools, with offline support
   * @returns {Promise<Array>} Array of schools
   */
  getAllSchools: async () => {
    try {
      // Get from local IndexedDB
      const localSchools = await dbService.getAll(STORES.SCHOOLS);
      
      return localSchools;
    } catch (error) {
      console.error('Error getting all schools locally:', error);
      toast.error('Failed to load schools.');
      throw error;
    }
  },

  /**
   * Create a new school locally first, then attempt to sync with server
   * @param {Object} schoolData - School data
   * @returns {Promise<Object>} Created school
   */
  createSchool: async (schoolData) => {
    try {
      // Add locally first
      const localSchool = {
        ...schoolData,
        local_created_at: new Date().toISOString(),
        synced: false
      };
      
      const id = await dbService.add(STORES.SCHOOLS, localSchool);
      
      return { ...localSchool, id };
    } catch (error) {
      console.error('Error creating school locally:', error);
      toast.error('Failed to create school. Please try again.');
      throw error;
    }
  },
};

export default localSchoolService;