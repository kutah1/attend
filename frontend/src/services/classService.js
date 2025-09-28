/**
 * Class Service
 * 
 * Handles all API interactions for classes
 */

import apiClient from './apiClient';
import dbService, { STORES } from './dbService';

const classService = {
  getClasses: async (schoolId) => {
    try {
      const classes = await dbService.getAll(STORES.CLASSES);
      // Filter by schoolId if necessary, assuming classes are associated with a school
      return classes.filter(cls => cls.school_id === schoolId);
    } catch (error) {
      console.error('Error fetching classes from local DB:', error);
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
      const id = await dbService.add(STORES.CLASSES, classData);
      return { id, ...classData };
    } catch (error) {
      console.error('Error creating class locally:', error);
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
      await dbService.put(STORES.CLASSES, { id: classId, ...classData });
      return { id: classId, ...classData };
    } catch (error) {
      console.error('Error updating class locally:', error);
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
      await dbService.delete(STORES.CLASSES, classId);
      return { message: 'Class deleted locally' };
    } catch (error) {
      console.error('Error deleting class locally:', error);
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