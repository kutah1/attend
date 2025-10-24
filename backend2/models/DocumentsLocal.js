import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ImprovedSyncService from '../services/improvedSyncService.js';

class DocumentsLocal {
  static async create(documentData) {
    const db = await getDbConnection();
    const id = uuidv4();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'INSERT INTO documents_local (id, school_id, file_path, file_name, file_type, is_downloaded, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          id,
          documentData.school_id,
          documentData.file_path,
          documentData.file_name,
          documentData.file_type,
          documentData.is_downloaded || 0,
          documentData.is_deleted || 0,
          now,
          now
        ]
      );
      
      const record = await db.get('SELECT * FROM documents_local WHERE id = ?', [id]);
      if (record) {
        await ImprovedSyncService.trackChange(db, 'documents_local', id, 'insert', record);
      }
      return record;
    } catch (error) {
      console.error('Error creating local document record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findAll(filters = {}) {
    const db = await getDbConnection();
    try {
      let query = 'SELECT * FROM documents_local';
      const params = [];
      const conditions = [];

      if (filters.school_id) {
        conditions.push('school_id = ?');
        params.push(filters.school_id);
      }
      if (filters.is_deleted !== undefined) {
        conditions.push('is_deleted = ?');
        params.push(filters.is_deleted ? 1 : 0);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      const records = await db.all(query, params);
      return records;
    } catch (error) {
      console.error('Error finding local document records:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findById(id) {
    const db = await getDbConnection();
    try {
      const record = await db.get('SELECT * FROM documents_local WHERE id = ?', [id]);
      return record;
    } catch (error) {
      console.error('Error finding local document record by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findByFilePathAndSchoolId(filePath, schoolId) {
    const db = await getDbConnection();
    try {
      const record = await db.get('SELECT * FROM documents_local WHERE file_path = ? AND school_id = ?', [filePath, schoolId]);
      return record;
    } catch (error) {
      console.error('Error finding local document record by file path and school ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async update(id, documentData) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      const fields = [];
      const params = [];

      if (documentData.school_id !== undefined) { fields.push('school_id = ?'); params.push(documentData.school_id); }
      if (documentData.file_path !== undefined) { fields.push('file_path = ?'); params.push(documentData.file_path); }
      if (documentData.file_name !== undefined) { fields.push('file_name = ?'); params.push(documentData.file_name); }
      if (documentData.file_type !== undefined) { fields.push('file_type = ?'); params.push(documentData.file_type); }
      if (documentData.is_downloaded !== undefined) { fields.push('is_downloaded = ?'); params.push(documentData.is_downloaded ? 1 : 0); }
      if (documentData.is_deleted !== undefined) { fields.push('is_deleted = ?'); params.push(documentData.is_deleted ? 1 : 0); }
      
      fields.push('updated_at = ?');
      params.push(now);
      params.push(id);

      if (fields.length === 0) {
        return this.findById(id);
      }

      await db.run(
        `UPDATE documents_local SET ${fields.join(', ')} WHERE id = ?`,
        params
      );
      
      const updatedRecord = await db.get('SELECT * FROM documents_local WHERE id = ?', [id]);
      if (updatedRecord) {
        await ImprovedSyncService.trackChange('documents_local', id, 'update', updatedRecord);
      }
      return updatedRecord;
    } catch (error) {
      console.error('Error updating local document record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    try {
      await db.run('UPDATE documents_local SET is_deleted = 1, updated_at = ? WHERE id = ?', [now, id]);
      await ImprovedSyncService.trackChange(db, 'documents_local', id, 'delete', { id });
    } catch (error) {
      console.error('Error soft-deleting local document record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default DocumentsLocal;