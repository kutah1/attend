import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';

class Class {
  static async create(classData) {
    const db = await getDbConnection();
    const id = uuidv4();
    
    try {
      await db.run(
        'INSERT INTO classes (id, name, school_id, grade, section, room, schedule) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, classData.name, classData.school_id, classData.grade, classData.section, classData.room, classData.schedule]
      );
      
      const createdClass = await db.get('SELECT * FROM classes WHERE id = ?', [id]);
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
  static async update(id, classData) {
    const db = await getDbConnection();
    
    try {
      await db.run(
        'UPDATE classes SET name = ?, grade = ?, section = ?, room = ?, schedule = ? WHERE id = ?',
        [classData.name, classData.grade, classData.section, classData.room, classData.schedule, id]
      );
      
      const updatedClass = await db.get('SELECT * FROM classes WHERE id = ?', [id]);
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
    
    try {
      await db.run('DELETE FROM classes WHERE id = ?', [id]);
    } catch (error) {
      console.error('Error deleting class:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default Class;