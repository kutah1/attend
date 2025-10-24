import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ImprovedSyncService from '../services/improvedSyncService.js';

class ExportJob {
  static async create(jobData) {
    const db = await getDbConnection();
    const id = uuidv4();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'INSERT INTO export_jobs_local (id, school_id, export_type, filters, status, file_path, error_details, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          id,
          jobData.school_id,
          jobData.export_type,
          jobData.filters ? JSON.stringify(jobData.filters) : null,
          jobData.status || 'pending',
          jobData.file_path || null,
          jobData.error_details || null,
          jobData.created_by,
          now,
          now
        ]
      );
      
      const record = await db.get('SELECT * FROM export_jobs_local WHERE id = ?', [id]);
      if (record) {
        await ImprovedSyncService.trackChange(db, 'export_jobs_local', id, 'insert', record);
      }
      return record;
    } catch (error) {
      console.error('Error creating export job record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findAll(filters = {}) {
    const db = await getDbConnection();
    try {
      let query = 'SELECT * FROM export_jobs_local';
      const params = [];
      const conditions = [];

      if (filters.school_id) {
        conditions.push('school_id = ?');
        params.push(filters.school_id);
      }
      if (filters.status) {
        conditions.push('status = ?');
        params.push(filters.status);
      }
      if (filters.export_type) {
        conditions.push('export_type = ?');
        params.push(filters.export_type);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      const records = await db.all(query, params);
      return records.map(record => ({
        ...record,
        filters: record.filters ? JSON.parse(record.filters) : null
      }));
    } catch (error) {
      console.error('Error finding export job records:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findById(id) {
    const db = await getDbConnection();
    try {
      const record = await db.get('SELECT * FROM export_jobs_local WHERE id = ?', [id]);
      if (record) {
        record.filters = record.filters ? JSON.parse(record.filters) : null;
      }
      return record;
    } catch (error) {
      console.error('Error finding export job record by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async update(id, jobData) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      const fields = [];
      const params = [];

      if (jobData.school_id !== undefined) { fields.push('school_id = ?'); params.push(jobData.school_id); }
      if (jobData.export_type !== undefined) { fields.push('export_type = ?'); params.push(jobData.export_type); }
      if (jobData.filters !== undefined) { fields.push('filters = ?'); params.push(jobData.filters ? JSON.stringify(jobData.filters) : null); }
      if (jobData.status !== undefined) { fields.push('status = ?'); params.push(jobData.status); }
      if (jobData.file_path !== undefined) { fields.push('file_path = ?'); params.push(jobData.file_path); }
      if (jobData.error_details !== undefined) { fields.push('error_details = ?'); params.push(jobData.error_details); }
      if (jobData.created_by !== undefined) { fields.push('created_by = ?'); params.push(jobData.created_by); }
      
      fields.push('updated_at = ?');
      params.push(now);
      params.push(id);

      if (fields.length === 0) {
        return this.findById(id);
      }

      await db.run(
        `UPDATE export_jobs_local SET ${fields.join(', ')} WHERE id = ?`,
        params
      );
      
      const updatedRecord = await db.get('SELECT * FROM export_jobs_local WHERE id = ?', [id]);
      if (updatedRecord) {
        updatedRecord.filters = updatedRecord.filters ? JSON.parse(updatedRecord.filters) : null;
        await ImprovedSyncService.trackChange('export_jobs_local', id, 'update', updatedRecord);
      }
      return updatedRecord;
    } catch (error) {
      console.error('Error updating export job record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    try {
      await db.run('DELETE FROM export_jobs_local WHERE id = ?', [id]);
      await ImprovedSyncService.trackChange(db, 'export_jobs_local', id, 'delete', { id });
    } catch (error) {
      console.error('Error deleting export job record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default ExportJob;