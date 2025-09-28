import AuditService from '../services/auditService.js';

class AuditLog {
  static async log(logData) {
    try {
      return await AuditService.log(logData);
    } catch (error) {
      console.error('Error creating audit log:', error);
      throw error;
    }
  }
  
  static async findBySchool(schoolId, limit = 100, action = null) {
    try {
      return await AuditService.getAuditLogs(schoolId, limit, action);
    } catch (error) {
      console.error('Error finding audit logs:', error);
      throw error;
    }
  }
  
  static async findByEntity(entityType, entityId) {
    try {
      return await AuditService.getEntityAuditLogs(entityType, entityId);
    } catch (error) {
      console.error('Error finding entity audit logs:', error);
      throw error;
    }
  }
  static async getRecentLogs(schoolId, limit = 5, actor = null) {
    try {
      return await AuditService.getAuditLogs(schoolId, limit, actor);
    } catch (error) {
      console.error('Error getting recent audit logs:', error);
      throw error;
    }
  }
}

export default AuditLog;