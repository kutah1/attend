import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ImprovedSyncService from '../services/improvedSyncService.js';

class Class {
  static async create(classData) {
    const db = await getDbConnection();
    const id = uuidv4();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'INSERT INTO classes (id, name, school_id, grade, section, room, schedule, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, classData.name, classData.school_id, classData.grade, classData.section, classData.room, classData.schedule, 0, now, now]
      );
      
      const createdClass = await db.get('SELECT * FROM classes WHERE id = ?', [id]);
      if (createdClass) {
        await ImprovedSyncService.trackChange(db, 'classes', id, 'insert', createdClass);
      }
      return createdClass;
    } catch (error) {
      console.error('Error creating class:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findAll(schoolId) {
    const db = await getDbConnection();
    
    try {
      let classes;
      if (schoolId) {
        classes = await db.all('SELECT * FROM classes WHERE school_id = ?', [schoolId]);
      } else {
        classes = await db.all('SELECT * FROM classes');
      }
      return classes;
    } catch (error) {
      console.error('Error finding classes:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findById(id) {
    const db = await getDbConnection();
    
    try {
      const classRecord = await db.get('SELECT * FROM classes WHERE id = ?', [id]);
      return classRecord;
    } catch (error) {
      console.error('Error finding class by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findByNameAndSchoolId(name, schoolId) {
    const db = await getDbConnection();
    try {
      const classRecord = await db.get('SELECT * FROM classes WHERE name = ? AND school_id = ?', [name, schoolId]);
      return classRecord;
    } catch (error) {
      console.error('Error finding class by name and school ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  static async update(id, classData) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'UPDATE classes SET name = ?, grade = ?, section = ?, room = ?, schedule = ?, is_deleted = ?, updated_at = ? WHERE id = ?',
        [classData.name, classData.grade, classData.section, classData.room, classData.schedule, classData.is_deleted, now, id]
      );
      
      const updatedClass = await db.get('SELECT * FROM classes WHERE id = ?', [id]);
      if (updatedClass) {
        await ImprovedSyncService.trackChange(db, 'classes', id, 'update', updatedClass);
      }
      return updatedClass;
    } catch (error) {
      console.error('Error updating class:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      await db.run('UPDATE classes SET is_deleted = 1, updated_at = ? WHERE id = ?', [now, id]);
      await ImprovedSyncService.trackChange(db, 'classes', id, 'delete', { id });
    } catch (error) {
      console.error('Error deleting class:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default Class;