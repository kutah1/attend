/**
 * Teacher Service
 * 
 * Handles all API interactions for teachers
 */

import apiClient from './apiClient';

const teacherService = {
  /**
   * Register a new teacher
   * @param {Object} teacherData - Teacher registration data
   * @returns {Promise<Object>} Registered teacher data
   */
  registerTeacher: async (teacherData) => {
    try {
      const response = await apiClient.post('/teachers', teacherData);
      return response.data;
    } catch (error) {
      console.error('Error registering teacher:', error);
      throw error;
    }
  },

  /**
   * Get teachers for a school
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of teachers
   */
  getTeachersBySchool: async (schoolId) => {
    try {
      const response = await apiClient.get(`/teachers?school_id=${schoolId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching teachers for school ${schoolId}:`, error);
      throw error;
    }
  },

  /**
   * Get a teacher by ID
   * @param {string} teacherId - Teacher ID
   * @returns {Promise<Object>} Teacher data
   */
  getTeacherById: async (teacherId) => {
    try {
      const response = await apiClient.get(`/teachers/${teacherId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching teacher with ID ${teacherId}:`, error);
      throw error;
    }
  },

  /**
   * Approve a teacher
   * @param {string} teacherId - Teacher ID to approve
   * @returns {Promise<Object>} Updated teacher data
   */
  approveTeacher: async (teacherId) => {
    try {
      const response = await apiClient.post(`/teachers/${teacherId}/approve`);
      return response.data;
    } catch (error) {
      console.error(`Error approving teacher with ID ${teacherId}:`, error);
      throw error;
    }
  },

  /**
   * Update a teacher's profile
   * @param {string} teacherId - Teacher ID
   * @param {Object} teacherData - Updated teacher data
   * @returns {Promise<Object>} Updated teacher
   */
  updateTeacher: async (teacherId, teacherData) => {
    try {
      const response = await apiClient.put(`/teachers/${teacherId}`, teacherData);
      return response.data;
    } catch (error) {
      console.error(`Error updating teacher with ID ${teacherId}:`, error);
      throw error;
    }
  },

  /**
   * Delete a teacher
   * @param {string} teacherId - Teacher ID
   * @returns {Promise<Object>} Response
   */
  deleteTeacher: async (teacherId) => {
    try {
      const response = await apiClient.delete(`/teachers/${teacherId}`);
      return response.data;
    } catch (error) {
      console.error(`Error deleting teacher with ID ${teacherId}:`, error);
      throw error;
    }
  }
};

export default teacherService;