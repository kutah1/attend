import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ImprovedSyncService from '../services/improvedSyncService.js';

class School {
  static async create(schoolData) {
    const db = await getDbConnection();
    const id = uuidv4();
    const slug = schoolData.slug || schoolData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const now = new Date().toISOString();

    try {
      await db.run(
        'INSERT INTO schools_local (id, slug, name, plan_code, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, slug, schoolData.name, schoolData.plan_code || 'FREE', 0, now, now]
      );
      
      const school = await db.get('SELECT * FROM schools_local WHERE id = ?', [id]);
      if (school) {
        await ImprovedSyncService.trackChange(db, 'schools', id, 'insert', school);
      }
      return school;
    } catch (error) {
      console.error('Error creating school:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findAll() {
    const db = await getDbConnection();
    
    try {
      const schools = await db.all('SELECT * FROM schools_local');
      return schools;
    } catch (error) {
      console.error('Error finding schools:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findById(id) {
    const db = await getDbConnection();
    
    try {
      const school = await db.get('SELECT * FROM schools_local WHERE id = ?', [id]);
      return school;
    } catch (error) {
      console.error('Error finding school by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findBySlug(slug) {
    const db = await getDbConnection();
    
    try {
      const school = await db.get('SELECT * FROM schools_local WHERE slug = ?', [slug]);
      return school;
    } catch (error) {
      console.error('Error finding school by slug:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findByName(name) {
    const db = await getDbConnection();
    
    try {
      const school = await db.get('SELECT * FROM schools_local WHERE LOWER(name) = LOWER(?)', [name]);
      return school;
    } catch (error) {
      console.error('Error finding school by name:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async update(id, schoolData) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'UPDATE schools_local SET name = ?, plan_code = ?, slug = ?, is_deleted = ?, updated_at = ? WHERE id = ?',
        [schoolData.name, schoolData.plan_code, schoolData.slug, schoolData.is_deleted, now, id]
      );
      
      const updatedSchool = await db.get('SELECT * FROM schools_local WHERE id = ?', [id]);
      if (updatedSchool) {
        await ImprovedSyncService.trackChange(db, 'schools', id, 'update', updatedSchool);
      }
      return updatedSchool;
    } catch (error) {
      console.error('Error updating school:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  static async delete(id) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      await db.run('UPDATE schools_local SET is_deleted = 1, updated_at = ? WHERE id = ?', [now, id]);
      await ImprovedSyncService.trackChange(db, 'schools', id, 'delete', { id });
    } catch (error) {
      console.error('Error deleting school:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default School;