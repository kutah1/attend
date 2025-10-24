import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import SupabaseService from './supabaseService.js';

class AuditService {
  static async log(logData) {
    const db = await getDbConnection();
    const id = uuidv4();

    try {
      if (!logData.school_id || !logData.actor || !logData.action) {
        throw new Error('School ID, actor, and action are required for audit logs');
      }

      let details = logData.details;
      if (typeof details === 'object' && details !== null) {
        details = JSON.stringify(details);
      }

      await db.run(
        'INSERT INTO audit_logs_local (id, school_id, actor, action, details, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [id, logData.school_id, logData.actor, logData.action, details, new Date().toISOString()]
      );

      const log = await db.get('SELECT * FROM audit_logs_local WHERE id = ?', [id]);

      // Try to sync to Supabase, but ignore failures
      // if (SupabaseService.syncAuditLog) {
      //   try {
      //     await SupabaseService.syncAuditLog(log);
      //   } catch (err) {
      //     console.error('Error syncing audit log to cloud:', err.message);
      //   }
      // }

      return log;
    } catch (error) {
      console.error('Error creating audit log:', error);
      throw error;
    }
  }

  static async getAuditLogs(schoolId, limit = 100, action = null) {
    const db = await getDbConnection();
    try {
      let query = 'SELECT * FROM audit_logs_local WHERE school_id = ?';
      const params = [schoolId];

      if (action) {
        query += ' AND action = ?';
        params.push(action);
      }

      query += ' ORDER BY created_at DESC LIMIT ?';
      params.push(limit);

      return await db.all(query, params);
    } catch (error) {
      console.error('Error getting audit logs:', error);
      throw error;
    }
  }

  static async getEntityAuditLogs(entityType, entityId) {
    const db = await getDbConnection();
    try {
      return await db.all(
        `SELECT * FROM audit_logs_local WHERE 
         (action LIKE ? OR
         json_extract(details, '$."${entityType}_id"') = ? OR 
         json_extract(details, '$."${entityType}_code"') = ?)
         ORDER BY created_at DESC`,
        [`%${entityType.toUpperCase()}%`, entityId, entityId]
      );
    } catch (error) {
      console.error('Error getting entity audit logs:', error);
      throw error;
    }
  }
}

export default AuditService;
