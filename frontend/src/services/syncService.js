/**
 * Sync Service
 * 
 * Handles API interactions for cloud synchronization
 */

import apiClient from './apiClient';

const syncService = {
  /**
   * Get sync status
   * @returns {Promise<Object>} Sync status information
   */
  getSyncStatus: async () => {
    try {
      const response = await apiClient.get('/sync/status');
      return response.data;
    } catch (error) {
      console.error('Error getting sync status:', error);
      throw error;
    }
  },

  /**
   * Push local changes to cloud
   * @returns {Promise<Object>} Sync results
   */
  pushToCloud: async () => {
    try {
      const response = await apiClient.post('/sync/push');
      return response.data;
    } catch (error) {
      console.error('Error pushing changes to cloud:', error);
      throw error;
    }
  },
  
  /**
   * Push a specific item to the cloud
   * @param {Object} item - The item to push (entity, operation, data)
   * @returns {Promise<Object>} Sync result for this item
   */
  pushItemToCloud: async (item) => {
    try {
      const response = await apiClient.post('/sync/push/item', item);
      return response.data;
    } catch (error) {
      console.error(`Error pushing ${item.entity} to cloud:`, error);
      throw error;
    }
  },

  /**
   * Pull cloud changes to local
   * @returns {Promise<Object>} Sync results
   */
  pullFromCloud: async () => {
    try {
      const response = await apiClient.post('/sync/pull');
      return response.data;
    } catch (error) {
      console.error('Error pulling changes from cloud:', error);
      throw error;
    }
  },

  /**
   * Perform full sync (push and pull)
   * @returns {Promise<Object>} Full sync results
   */
  fullSync: async () => {
    try {
      // First push local changes
      const pushResult = await syncService.pushToCloud();
      
      // Then pull cloud changes
      const pullResult = await syncService.pullFromCloud();
      
      return {
        push: pushResult,
        pull: pullResult,
        success: pushResult.success && pullResult.success
      };
    } catch (error) {
      console.error('Error performing full sync:', error);
      throw error;
    }
  }
};

export default syncService;