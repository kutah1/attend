import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import SupabaseService from './supabaseService.js';

class AuditService {
  /**
   * Create an audit log entry and sync to cloud
   * @param {Object} logData - The audit log data
   * @returns {Object} The created audit log
   */
  static async log(logData) {
    const db = await getDbConnection();
    const id = uuidv4();
    
    try {
      // Validate required fields
      if (!logData.school_id || !logData.actor || !logData.action) {
        throw new Error('School ID, actor, and action are required for audit logs');
      }
      
      // Format details as JSON string if it's an object
      let details = logData.details;
      if (typeof details === 'object' && details !== null) {
        details = JSON.stringify(details);
      }
      
      // Insert into local database
      await db.run(
        'INSERT INTO audit_logs (id, school_id, actor, action, details) VALUES (?, ?, ?, ?, ?)',
        [id, logData.school_id, logData.actor, logData.action, details]
      );
      
      // Get the created log
      const log = await db.get('SELECT * FROM audit_logs WHERE id = ?', [id]);
      
      // Sync to cloud (don't wait for completion)
      SupabaseService.syncAuditLog(log).catch(err => {
        console.error('Error syncing audit log to cloud:', err);
      });
      
      return log;
    } catch (error) {
      console.error('Error creating audit log:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  /**
   * Get audit logs for a school
   * @param {String} schoolId - The school ID
   * @param {Number} limit - Max number of logs to return
   * @param {String} action - Filter by action type
   * @returns {Array} The audit logs
   */
  static async getAuditLogs(schoolId, limit = 100, action = null) {
    const db = await getDbConnection();
    
    try {
      let query = 'SELECT * FROM audit_logs WHERE school_id = ?';
      const params = [schoolId];
      
      if (action) {
        query += ' AND action = ?';
        params.push(action);
      }
      
      query += ' ORDER BY timestamp DESC LIMIT ?';
      params.push(limit);
      
      const logs = await db.all(query, params);
      return logs;
    } catch (error) {
      console.error('Error getting audit logs:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  /**
   * Get audit logs for a specific entity
   * @param {String} entityType - The entity type (teacher, student, etc)
   * @param {String} entityId - The entity ID
   * @returns {Array} The audit logs
   */
  static async getEntityAuditLogs(entityType, entityId) {
    const db = await getDbConnection();
    
    try {
      // Search in details column using JSON operators
      const logs = await db.all(
        `SELECT * FROM audit_logs WHERE 
         json_extract(details, '$."${entityType}_id"') = ? OR 
         json_extract(details, '$."${entityType}_code"') = ?
         ORDER BY timestamp DESC`,
        [entityId, entityId]
      );
      
      return logs;
    } catch (error) {
      console.error('Error getting entity audit logs:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default AuditService;