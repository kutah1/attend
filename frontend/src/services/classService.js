/**
 * Class Service
 * 
 * Handles all API interactions for classes
 */

import apiClient from './apiClient';

const classService = {
  /**
   * Get classes for a school
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of classes
   */
  getClassesBySchool: async (schoolId) => {
    try {
      const response = await apiClient.get(`/classes?school_id=${schoolId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching classes for school ${schoolId}:`, error);
      throw error;
    }
  },

  /**
   * Get a class by ID
   * @param {string} classId - Class ID
   * @returns {Promise<Object>} Class data
   */
  getClassById: async (classId) => {
    try {
      const response = await apiClient.get(`/classes/${classId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching class with ID ${classId}:`, error);
      throw error;
    }
  },

  /**
   * Create a new class
   * @param {Object} classData - Class data with school_id
   * @returns {Promise<Object>} Created class
   */
  createClass: async (classData) => {
    try {
      const response = await apiClient.post('/classes', classData);
      return response.data;
    } catch (error) {
      console.error('Error creating class:', error);
      throw error;
    }
  },

  /**
   * Update a class
   * @param {string} classId - Class ID
   * @param {Object} classData - Updated class data
   * @returns {Promise<Object>} Updated class
   */
  updateClass: async (classId, classData) => {
    try {
      const response = await apiClient.put(`/classes/${classId}`, classData);
      return response.data;
    } catch (error) {
      console.error(`Error updating class with ID ${classId}:`, error);
      throw error;
    }
  },

  /**
   * Delete a class
   * @param {string} classId - Class ID
   * @returns {Promise<Object>} Response
   */
  deleteClass: async (classId) => {
    try {
      const response = await apiClient.delete(`/classes/${classId}`);
      return response.data;
    } catch (error) {
      console.error(`Error deleting class with ID ${classId}:`, error);
      throw error;
    }
  },

  /**
   * Get students for a class
   * @param {string} classId - Class ID
   * @returns {Promise<Array>} Array of students
   */
  getStudentsByClass: async (classId) => {
    try {
      const response = await apiClient.get(`/students?class_id=${classId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching students for class ${classId}:`, error);
      throw error;
    }
  }
};

export default classService;