
import apiClient from './apiClient';

const reportService = {
  getClassReport: async (classId) => {
    try {
      const response = await apiClient.get(`/reports/class/${classId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching class report for class ${classId}:`, error);
      throw error;
    }
  },

  getStudentReport: async (studentCode) => {
    try {
      const response = await apiClient.get(`/reports/student/${studentCode}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching student report for student ${studentCode}:`, error);
      throw error;
    }
  },
};

export default reportService;
