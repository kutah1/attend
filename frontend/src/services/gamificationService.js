
import apiClient from './apiClient';

const gamificationService = {
  getTeacherLeaderboard: async (schoolId) => {
    try {
      const response = await apiClient.get(`/gamification/teacher-leaderboard?school_id=${schoolId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching teacher leaderboard for school ${schoolId}:`, error);
      throw error;
    }
  },

  getClassCharts: async (classId, period) => {
    try {
      const response = await apiClient.get(`/gamification/class/${classId}/charts?period=${period}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching class charts for class ${classId}:`, error);
      throw error;
    }
  },
  getAchievements: async (schoolId) => {
    try {
      const response = await apiClient.get(`/gamification/achievements?school_id=${schoolId}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching achievements for school ${schoolId}:`, error);
      throw error;
    }
  },
};

export default gamificationService;
