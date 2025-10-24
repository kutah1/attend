import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ImprovedSyncService from '../services/improvedSyncService.js';

class ImportStagingLocal {
  static async create(stagingData) {
    const db = await getDbConnection();
    const id = uuidv4();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'INSERT INTO import_staging_local (id, school_id, upload_timestamp, data_type, raw_data_json, status, error_details, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          id,
          stagingData.school_id,
          stagingData.upload_timestamp || now,
          stagingData.data_type,
          JSON.stringify(stagingData.raw_data_json),
          stagingData.status || 'draft',
          stagingData.error_details || null,
          stagingData.created_by
        ]
      );
      
      const record = await db.get('SELECT * FROM import_staging_local WHERE id = ?', [id]);
      if (record) {
        await ImprovedSyncService.trackChange(db, 'import_staging_local', id, 'insert', record);
      }
      return record;
    } catch (error) {
      console.error('Error creating import staging record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findAll(filters = {}) {
    const db = await getDbConnection();
    try {
      let query = 'SELECT * FROM import_staging_local';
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
      if (filters.data_type) {
        conditions.push('data_type = ?');
        params.push(filters.data_type);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      const records = await db.all(query, params);
      return records.map(record => ({
        ...record,
        raw_data_json: JSON.parse(record.raw_data_json)
      }));
    } catch (error) {
      console.error('Error finding import staging records:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findById(id) {
    const db = await getDbConnection();
    try {
      const record = await db.get('SELECT * FROM import_staging_local WHERE id = ?', [id]);
      if (record) {
        record.raw_data_json = JSON.parse(record.raw_data_json);
      }
      return record;
    } catch (error) {
      console.error('Error finding import staging record by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async update(id, stagingData) {
    const db = await getDbConnection();
    
    try {
      const fields = [];
      const params = [];

      if (stagingData.school_id !== undefined) { fields.push('school_id = ?'); params.push(stagingData.school_id); }
      if (stagingData.upload_timestamp !== undefined) { fields.push('upload_timestamp = ?'); params.push(stagingData.upload_timestamp); }
      if (stagingData.data_type !== undefined) { fields.push('data_type = ?'); params.push(stagingData.data_type); }
      if (stagingData.raw_data_json !== undefined) { fields.push('raw_data_json = ?'); params.push(JSON.stringify(stagingData.raw_data_json)); }
      if (stagingData.status !== undefined) { fields.push('status = ?'); params.push(stagingData.status); }
      if (stagingData.error_details !== undefined) { fields.push('error_details = ?'); params.push(stagingData.error_details); }
      if (stagingData.created_by !== undefined) { fields.push('created_by = ?'); params.push(stagingData.created_by); }
      
      params.push(id);

      if (fields.length === 0) {
        return this.findById(id);
      }

      await db.run(
        `UPDATE import_staging_local SET ${fields.join(', ')} WHERE id = ?`,
        params
      );
      
      const updatedRecord = await db.get('SELECT * FROM import_staging_local WHERE id = ?', [id]);
      if (updatedRecord) {
        updatedRecord.raw_data_json = JSON.parse(updatedRecord.raw_data_json);
        await ImprovedSyncService.trackChange('import_staging_local', id, 'update', updatedRecord);
      }
      return updatedRecord;
    } catch (error) {
      console.error('Error updating import staging record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    try {
      await db.run('DELETE FROM import_staging_local WHERE id = ?', [id]);
      await ImprovedSyncService.trackChange(db, 'import_staging_local', id, 'delete', { id });
    } catch (error) {
      console.error('Error deleting import staging record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default ImportStagingLocal;