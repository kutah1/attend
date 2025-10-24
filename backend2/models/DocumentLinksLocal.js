import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ImprovedSyncService from '../services/improvedSyncService.js';

class DocumentLinksLocal {
  static async create(linkData) {
    const db = await getDbConnection();
    const id = uuidv4();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'INSERT INTO document_links_local (id, document_id, entity_id, entity_type, created_at) VALUES (?, ?, ?, ?, ?)',
        [
          id,
          linkData.document_id,
          linkData.entity_id,
          linkData.entity_type,
          now
        ]
      );
      
      const record = await db.get('SELECT * FROM document_links_local WHERE id = ?', [id]);
      if (record) {
        await ImprovedSyncService.trackChange(db, 'document_links_local', id, 'insert', record);
      }
      return record;
    } catch (error) {
      console.error('Error creating local document link record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findAll(filters = {}) {
    const db = await getDbConnection();
    try {
      let query = 'SELECT * FROM document_links_local';
      const params = [];
      const conditions = [];

      if (filters.document_id) {
        conditions.push('document_id = ?');
        params.push(filters.document_id);
      }
      if (filters.entity_id) {
        conditions.push('entity_id = ?');
        params.push(filters.entity_id);
      }
      if (filters.entity_type) {
        conditions.push('entity_type = ?');
        params.push(filters.entity_type);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      const records = await db.all(query, params);
      return records;
    } catch (error) {
      console.error('Error finding local document link records:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findById(id) {
    const db = await getDbConnection();
    try {
      const record = await db.get('SELECT * FROM document_links_local WHERE id = ?', [id]);
      return record;
    } catch (error) {
      console.error('Error finding local document link record by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    try {
      await db.run('DELETE FROM document_links_local WHERE id = ?', [id]);
      await ImprovedSyncService.trackChange(db, 'document_links_local', id, 'delete', { id });
    } catch (error) {
      console.error('Error deleting local document link record:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default DocumentLinksLocal;