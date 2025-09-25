/**
 * Student Service
 * 
 * Handles all API interactions for students
 */

import apiClient from './apiClient';

const studentService = {
  /**
   * Get all students for a class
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
  },

  /**
   * Get students for a school
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of students
   */
  getStudentsBySchool: async (schoolId) => {
    try {
      const response = await apiClient.get(`/students?school_id=${schoolId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching students for school ${schoolId}:`, error);
      throw error;
    }
  },

  /**
   * Get a student by ID
   * @param {string} studentId - Student ID
   * @returns {Promise<Object>} Student data
   */
  getStudentById: async (studentId) => {
    try {
      const response = await apiClient.get(`/students/${studentId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching student with ID ${studentId}:`, error);
      throw error;
    }
  },

  /**
   * Add a new student
   * @param {Object} studentData - Student data with class_id and school_id
   * @returns {Promise<Object>} Created student
   */
  addStudent: async (studentData) => {
    try {
      const response = await apiClient.post('/students', studentData);
      return response.data;
    } catch (error) {
      console.error('Error creating student:', error);
      throw error;
    }
  },

  /**
   * Update a student
   * @param {string} studentId - Student ID
   * @param {Object} studentData - Updated student data
   * @returns {Promise<Object>} Updated student
   */
  updateStudent: async (studentId, studentData) => {
    try {
      const response = await apiClient.put(`/students/${studentId}`, studentData);
      return response.data;
    } catch (error) {
      console.error(`Error updating student with ID ${studentId}:`, error);
      throw error;
    }
  },

  /**
   * Delete a student
   * @param {string} studentId - Student ID
   * @returns {Promise<Object>} Response
   */
  deleteStudent: async (studentId) => {
    try {
      const response = await apiClient.delete(`/students/${studentId}`);
      return response.data;
    } catch (error) {
      console.error(`Error deleting student with ID ${studentId}:`, error);
      throw error;
    }
  },

  /**
   * Import students from CSV
   * @param {File} csvFile - CSV file containing student data
   * @param {string} schoolId - School ID
   * @param {string} classId - Optional class ID
   * @returns {Promise<Object>} Import results
   */
  importStudents: async (csvFile, schoolId, classId) => {
    try {
      const formData = new FormData();
      formData.append('csv', csvFile);
      formData.append('school_id', schoolId);
      
      if (classId) {
        formData.append('class_id', classId);
      }
      
      const response = await apiClient.post('/students/import', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      return response.data;
    } catch (error) {
      console.error('Error importing students:', error);
      throw error;
    }
  }
};

export default studentService;