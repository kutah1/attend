import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ImprovedSyncService from '../services/improvedSyncService.js';

class AttendanceQueue {
  static async create(queueData) {
    const db = await getDbConnection();
    const id = uuidv4();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'INSERT INTO attendance_queue_local (id, school_id, teacher_code, date, payload, is_synced, sync_attempt_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          id,
          queueData.school_id,
          queueData.teacher_code,
          queueData.date,
          JSON.stringify(queueData.payload),
          queueData.is_synced || 0,
          queueData.sync_attempt_count || 0,
          now,
          now
        ]
      );
      
      const record = await db.get('SELECT * FROM attendance_queue_local WHERE id = ?', [id]);
      if (record) {
        await ImprovedSyncService.trackChange(db, 'attendance_queue_local', id, 'insert', record);
      }
      return record;
    } catch (error) {
      console.error('Error creating attendance queue record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findAll(filters = {}) {
    const db = await getDbConnection();
    try {
      let query = 'SELECT * FROM attendance_queue_local';
      const params = [];
      const conditions = [];

      if (filters.school_id) {
        conditions.push('school_id = ?');
        params.push(filters.school_id);
      }
      if (filters.is_synced !== undefined) {
        conditions.push('is_synced = ?');
        params.push(filters.is_synced ? 1 : 0);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      const records = await db.all(query, params);
      return records.map(record => ({
        ...record,
        payload: JSON.parse(record.payload)
      }));
    } catch (error) {
      console.error('Error finding attendance queue records:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findById(id) {
    const db = await getDbConnection();
    try {
      const record = await db.get('SELECT * FROM attendance_queue_local WHERE id = ?', [id]);
      if (record) {
        record.payload = JSON.parse(record.payload);
      }
      return record;
    } catch (error) {
      console.error('Error finding attendance queue record by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async update(id, queueData) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      const fields = [];
      const params = [];

      if (queueData.school_id !== undefined) { fields.push('school_id = ?'); params.push(queueData.school_id); }
      if (queueData.teacher_code !== undefined) { fields.push('teacher_code = ?'); params.push(queueData.teacher_code); }
      if (queueData.date !== undefined) { fields.push('date = ?'); params.push(queueData.date); }
      if (queueData.payload !== undefined) { fields.push('payload = ?'); params.push(JSON.stringify(queueData.payload)); }
      if (queueData.is_synced !== undefined) { fields.push('is_synced = ?'); params.push(queueData.is_synced ? 1 : 0); }
      if (queueData.sync_attempt_count !== undefined) { fields.push('sync_attempt_count = ?'); params.push(queueData.sync_attempt_count); }
      
      fields.push('updated_at = ?');
      params.push(now);
      params.push(id);

      if (fields.length === 0) {
        return this.findById(id);
      }

      await db.run(
        `UPDATE attendance_queue_local SET ${fields.join(', ')} WHERE id = ?`,
        params
      );
      
      const updatedRecord = await db.get('SELECT * FROM attendance_queue_local WHERE id = ?', [id]);
      if (updatedRecord) {
        updatedRecord.payload = JSON.parse(updatedRecord.payload);
        await ImprovedSyncService.trackChange(db, 'attendance_queue_local', id, 'update', updatedRecord);
      }
      return updatedRecord;
    } catch (error) {
      console.error('Error updating attendance queue record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    try {
      await db.run('DELETE FROM attendance_queue_local WHERE id = ?', [id]);
      await ImprovedSyncService.trackChange(db, 'attendance_queue_local', id, 'delete', { id });
    } catch (error) {
      console.error('Error deleting attendance queue record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default AttendanceQueue;