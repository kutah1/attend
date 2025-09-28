/**
 * Local Admin Service
 *
 * Provides methods for working with admin-related data (e.g., plans) in the local IndexedDB
 * Supports offline-first approach where data is stored locally
 * and synced to server when connection is available
 */

import dbService, { STORES } from './dbService';
import adminService from './adminService';
import { toast } from 'react-toastify';

const localAdminService = {
  /**
   * Get school plan information from local data, with server fallback/update
   * @param {string} schoolId - School ID
   * @returns {Promise<Object>} School plan information
   */
  getSchoolPlanInfo: async (schoolId) => {
    try {
      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverPlanInfo = await adminService.getSchoolPlanInfo(schoolId);
          // Optionally update local cache with server plan info if needed
          // For plan info, we might not cache the full object, but rather the underlying data
          return serverPlanInfo;
        }
      } catch (serverError) {
        console.log('Failed to fetch school plan info from server. Using local data.', serverError);
        // Fall back to local data
      }

      // For now, return a mock or default local plan info if offline
      // In a real scenario, this would involve querying local DB for plan details
      return {
        school_id: schoolId,
        school_name: 'Local School',
        current_plan: 'free',
        limits: {
          max_students: 50,
          max_teachers: 5,
          max_classes: 3,
          features: ['basic_attendance', 'basic_reports']
        },
        usage: {
          students: 0,
          teachers: 0,
          classes: 0
        },
        status: {
          exceeded: false,
          warnings: []
        }
      };

    } catch (error) {
      console.error('Error getting school plan info locally:', error);
      toast.error('Failed to load school plan info.');
      throw error;
    }
  },

  /**
   * Get all available plans from local data, with server fallback/update
   * @returns {Promise<Array>} Array of available plans
   */
  getAvailablePlans: async () => {
    try {
      // Try to get from server first
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverPlans = await adminService.getAvailablePlans();
          // Optionally update local cache with server plans if needed
          return serverPlans;
        }
      } catch (serverError) {
        console.log('Failed to fetch available plans from server. Using local data.', serverError);
        // Fall back to local data
      }

      // For now, return mock or default local plans if offline
      return [
        {
          plan_code: 'free',
          name: 'Free Plan',
          description: 'Basic attendance tracking for small schools',
          limits: {
            max_students: 50,
            max_teachers: 5,
            max_classes: 3,
            features: ['basic_attendance', 'basic_reports']
          }
        },
        {
          plan_code: 'pro',
          name: 'Pro Plan',
          description: 'Standard attendance tracking with additional reporting and gamification',
          limits: {
            max_students: 200,
            max_teachers: 20,
            max_classes: 10,
            features: ['basic_attendance', 'advanced_reports', 'data_export', 'gamification']
          }
        }
      ];

    } catch (error) {
      console.error('Error getting available plans locally:', error);
      toast.error('Failed to load available plans.');
      throw error;
    }
  },

  /**
   * Update a school's plan locally first, then attempt to sync with server
   * @param {string} schoolId - School ID
   * @param {string} planCode - New plan code
   * @returns {Promise<Object>} Updated plan info
   */
  updateSchoolPlan: async (schoolId, planCode) => {
    try {
      // Update local school record with new plan code
      const localSchool = await dbService.getById(STORES.SCHOOLS, schoolId);
      if (localSchool) {
        await dbService.put(
          STORES.SCHOOLS,
          {
            ...localSchool,
            plan_code: planCode,
            local_updated_at: new Date().toISOString(),
            synced: false
          }
        );
      }

      // Try to sync with server if online
      try {
        const isOnline = navigator.onLine;
        if (isOnline) {
          const serverPlanInfo = await adminService.updateSchoolPlan(schoolId, planCode);
          // Optionally update local cache with server plan info if needed
          return serverPlanInfo;
        }
      } catch (syncError) {
        console.log('Failed to sync plan update with server. Will sync later.', syncError);
        toast.warning('Plan updated locally. Will sync when connected.');
        // We don't throw here since local storage was successful
      }

      // Return local representation of updated plan
      return {
        school_id: schoolId,
        current_plan: planCode,
        // ... other local plan info details (mocked for now)
      };

    } catch (error) {
      console.error('Error updating school plan locally:', error);
      toast.error('Failed to update school plan. Please try again.');
      throw error;
    }
  },
};

export default localAdminService;