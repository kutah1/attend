import dbService, { STORES } from './dbService';

const auditService = {
  getRecentActivities: async (schoolId, limit = 5) => {
    try {
      // Fetch audit logs from local IndexedDB
      // Assuming audit logs are stored with a timestamp and can be queried in reverse order
      const allAuditLogs = await dbService.getAll(STORES.AUDIT_LOGS);
      
      // Filter by schoolId if necessary (though local logs might not have schoolId directly)
      // For now, we'll assume local audit logs are relevant to the current user's school
      const filteredLogs = allAuditLogs.filter(log => log.school_id === schoolId || !log.school_id); // Adjust filtering as per actual local log structure

      // Sort by timestamp in descending order and apply limit
      const recentActivities = filteredLogs
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, limit);

      return recentActivities;
    } catch (error) {
      console.error(`Error fetching recent activities from local DB:`, error);
      // Fallback to API if local fails, or just throw error based on strictness
      throw error;
    }
  },
};

export default auditService;