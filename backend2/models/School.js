import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';

class School {
  static async create(schoolData) {
    const db = await getDbConnection();
    const id = uuidv4();
    
    try {
      await db.run(
        'INSERT INTO schools (id, name, plan_code) VALUES (?, ?, ?)',
        [id, schoolData.name, schoolData.plan_code || 'free']
      );
      
      const school = await db.get('SELECT * FROM schools WHERE id = ?', [id]);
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
      const schools = await db.all('SELECT * FROM schools');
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
      const school = await db.get('SELECT * FROM schools WHERE id = ?', [id]);
      return school;
    } catch (error) {
      console.error('Error finding school by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async update(id, schoolData) {
    const db = await getDbConnection();
    
    try {
      await db.run(
        'UPDATE schools SET name = ?, plan_code = ? WHERE id = ?',
        [schoolData.name, schoolData.plan_code, id]
      );
      
      const updatedSchool = await db.get('SELECT * FROM schools WHERE id = ?', [id]);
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
    
    try {
      await db.run('DELETE FROM schools WHERE id = ?', [id]);
    } catch (error) {
      console.error('Error deleting school:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default School;