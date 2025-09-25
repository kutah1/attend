/**
 * School Service
 * 
 * Handles all API interactions for schools
 */

import apiClient from './apiClient';

const schoolService = {
  /**
   * Get all schools
   * @returns {Promise<Array>} Array of schools
   */
  getAllSchools: async () => {
    try {
      const response = await apiClient.get('/schools');
      return response.data;
    } catch (error) {
      console.error('Error fetching schools:', error);
      throw error;
    }
  },

  /**
   * Get a school by ID
   * @param {string} schoolId - School ID
   * @returns {Promise<Object>} School data
   */
  getSchoolById: async (schoolId) => {
    try {
      const response = await apiClient.get(`/schools/${schoolId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching school with ID ${schoolId}:`, error);
      throw error;
    }
  },

  /**
   * Create a new school
   * @param {Object} schoolData - School data
   * @returns {Promise<Object>} Created school
   */
  createSchool: async (schoolData) => {
    try {
      const response = await apiClient.post('/schools', schoolData);
      return response.data;
    } catch (error) {
      console.error('Error creating school:', error);
      throw error;
    }
  },

  /**
   * Update a school
   * @param {string} schoolId - School ID
   * @param {Object} schoolData - Updated school data
   * @returns {Promise<Object>} Updated school
   */
  updateSchool: async (schoolId, schoolData) => {
    try {
      const response = await apiClient.put(`/schools/${schoolId}`, schoolData);
      return response.data;
    } catch (error) {
      console.error(`Error updating school with ID ${schoolId}:`, error);
      throw error;
    }
  }
};

export default schoolService;