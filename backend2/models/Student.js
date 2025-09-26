import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';

class Student {
  static async create(studentData) {
    const db = await getDbConnection();
    const id = uuidv4();
    
    // Generate a unique student code
    const studentCount = await db.get(
      'SELECT COUNT(*) as count FROM students WHERE school_id = ?', 
      [studentData.school_id]
    );
    const studentCode = `STU-${String(studentCount.count + 1).padStart(3, '0')}`;
    
    try {
      await db.run(
        'INSERT INTO students (id, student_code, class_id, school_id, first_name, last_name, is_active, enrolled_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          id, 
          studentCode, 
          studentData.class_id, 
          studentData.school_id,
          studentData.first_name || null,
          studentData.last_name || null,
          studentData.is_active,
          studentData.enrolled_at,
          new Date().toISOString() // ADDED THIS
        ]
      );
      
      const student = await db.get('SELECT * FROM students WHERE id = ?', [id]);
      return student;
    } catch (error) {
      console.error('Error creating student:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findAll(filters = {}) {
    const db = await getDbConnection();
    
    try {
      let query = 'SELECT * FROM students';
      const params = [];
      
      const conditions = [];
      
      if (filters.school_id) {
        conditions.push('school_id = ?');
        params.push(filters.school_id);
      }
      
      if (filters.class_id) {
        conditions.push('class_id = ?');
        params.push(filters.class_id);
      }
      
      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }
      
      const students = await db.all(query, params);
      return students;
    } catch (error) {
      console.error('Error finding students:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findById(id) {
    const db = await getDbConnection();
    
    try {
      const student = await db.get('SELECT * FROM students WHERE id = ?', [id]);
      return student;
    } catch (error) {
      console.error('Error finding student by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findByCode(studentCode) {
    const db = await getDbConnection();
    
    try {
      const student = await db.get('SELECT * FROM students WHERE student_code = ?', [studentCode]);
      return student;
    } catch (error) {
      console.error('Error finding student by code:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  static async update(id, studentData) {
    const db = await getDbConnection();
    
    try {
      await db.run(
        'UPDATE students SET class_id = ?, first_name = ?, last_name = ?, is_active = ?, enrolled_at = ? WHERE id = ?',
        [studentData.class_id, studentData.first_name, studentData.last_name, studentData.is_active, studentData.enrolled_at, id]
      );
      
      const updatedStudent = await db.get('SELECT * FROM students WHERE id = ?', [id]);
      return updatedStudent;
    } catch (error) {
      console.error('Error updating student:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    
    try {
      await db.run('DELETE FROM students WHERE id = ?', [id]);
    } catch (error) {
      console.error('Error deleting student:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default Student;