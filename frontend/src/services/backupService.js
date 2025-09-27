
import apiClient from './apiClient';

const backupService = {
  generateCsvBackup: async (classId) => {
    try {
      const response = await apiClient.post(`/backup/csv?class_id=${classId}`, {}, { responseType: 'blob' });
      return response.data;
    } catch (error) {
      console.error('Error generating CSV backup:', error);
      throw error;
    }
  },

  restoreBackup: async (backupData) => {
    try {
      const response = await apiClient.post('/backup/restore', backupData);
      return response.data;
    } catch (error) {
      console.error('Error restoring backup:', error);
      throw error;
    }
  },
};

export default backupService;
