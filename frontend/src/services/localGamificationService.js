/**
 * Local Gamification Service
 *
 * Provides methods for working with gamification data in the local IndexedDB
 * Supports offline-first approach for viewing gamification charts
 */

import gamificationService from './gamificationService';
import dbService, { STORES } from './dbService';
import { toast } from 'sonner';

const localGamificationService = {
  /**
   * Get class gamification charts from local data, with server fallback/update
   * @param {string} classId - Class ID
   * @param {string} period - Time period (day, week, month)
   * @returns {Promise<Object>} Class gamification chart data
   */
  getClassCharts: async (classId, period) => {
    try {
      const chartId = `${classId}-${period}`;
      let chartData = null;

      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverChartData = await gamificationService.getClassCharts(classId, period);
          // Store server data locally
          await dbService.put(STORES.GAMIFICATION_CHARTS, { id: chartId, class_id: classId, period, data: serverChartData }, false);
          chartData = serverChartData;
        }
      } catch (serverError) {
        console.log('Failed to fetch class charts from server. Using local data.', serverError);
        // Fall back to local cache
      }

      // If no server data or offline, try to get from local DB
      if (!chartData) {
        const localChart = await dbService.getById(STORES.GAMIFICATION_CHARTS, chartId);
        if (localChart) {
          chartData = localChart.data;
        } else {
          // If no local data, return empty or throw error
          toast.info('No local data available for class charts.');
          return { class_id: classId, class_name: 'N/A', period: period, daily_data: [], trends: {} };
        }
      }
      return chartData;
    } catch (error) {
      console.error('Error getting class charts locally:', error);
      toast.error('Failed to load class charts data.');
      throw error;
    }
  },

  /**
   * Get achievements from local data, with server fallback/update
   * @param {string} schoolId - School ID
   * @returns {Promise<Array>} Array of achievements
   */
  getAchievements: async (schoolId) => {
    try {
      let achievements = null;

      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverAchievements = await gamificationService.getAchievements(schoolId);
          // Store server data locally
          await dbService.put(STORES.ACHIEVEMENTS, { id: schoolId, data: serverAchievements }, false);
          achievements = serverAchievements;
        }
      } catch (serverError) {
        console.log('Failed to fetch achievements from server. Using local data.', serverError);
        // Fall back to local cache
      }

      // If no server data or offline, try to get from local DB
      if (!achievements) {
        const localAchievements = await dbService.getById(STORES.ACHIEVEMENTS, schoolId);
        if (localAchievements) {
          achievements = localAchievements.data;
        } else {
          // If no local data, return empty or throw error
          toast.info('No local data available for achievements.');
          return [];
        }
      }
      return achievements;
    } catch (error) {
      console.error('Error getting achievements locally:', error);
      toast.error('Failed to load achievements.');
      throw error;
    }
  },
};

export default localGamificationService;