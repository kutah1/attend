
import apiClient from './apiClient';

const adminService = {
  /**
   * Get detailed information about a school's current plan
   * @param {string} schoolId - The school ID to get plan info for
   * @returns {Promise<Object>} - The school's plan info including usage and limits
   */
  getSchoolPlanInfo: async (schoolId) => {
    try {
      const response = await apiClient.get(`/admin/plan/${schoolId}`);
      return response.data;
    } catch (error) {
      console.error(`Error getting plan info for school ${schoolId}:`, error);
      throw error;
    }
  },

  /**
   * Get all available plans that can be assigned to schools
   * @returns {Promise<Array>} - Array of available plans with their details
   */
  getAvailablePlans: async () => {
    try {
      const response = await apiClient.get('/admin/plans');
      return response.data;
    } catch (error) {
      console.error('Error getting available plans:', error);
      throw error;
    }
  },

  /**
   * Update a school's subscription plan
   * @param {string} schoolId - The school ID to update
   * @param {string} planCode - The plan code to assign (e.g., 'free', 'pro')
   * @returns {Promise<Object>} - The updated school plan information
   */
  updateSchoolPlan: async (schoolId, planCode) => {
    try {
      const response = await apiClient.put(`/admin/plan/${schoolId}`, { plan_code: planCode });
      return response.data;
    } catch (error) {
      console.error(`Error updating school plan for school ${schoolId}:`, error);
      throw error;
    }
  },
  
  /**
   * Get usage statistics for all entities in the system
   * @returns {Promise<Object>} - System-wide usage statistics
   */
  getSystemStats: async () => {
    try {
      const response = await apiClient.get('/admin/stats');
      return response.data;
    } catch (error) {
      console.error('Error getting system stats:', error);
      throw error;
    }
  }
};

export default adminService;
