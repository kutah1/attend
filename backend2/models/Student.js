import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ImprovedSyncService from '../services/improvedSyncService.js';

class Student {
  static async create(studentData) {
    const db = await getDbConnection();
    const id = uuidv4();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'INSERT INTO students_local (id, student_code, school_id, class_id, first_name, last_name, status, is_deleted, enrolled_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          id, 
          studentData.student_code, 
          studentData.school_id,
          studentData.class_id,
          studentData.first_name,
          studentData.last_name,
          studentData.status || 'enrolled',
          0,
          studentData.enrolled_at,
          now,
          now
        ]
      );
      
      const student = await db.get('SELECT * FROM students_local WHERE id = ?', [id]);
      if (student) {
        await ImprovedSyncService.trackChange(db, 'students_local', id, 'insert', student);
      }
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
      let query = 'SELECT * FROM students_local';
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
      const student = await db.get('SELECT * FROM students_local WHERE id = ?', [id]);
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
      const student = await db.get('SELECT * FROM students_local WHERE student_code = ?', [studentCode]);
      return student;
    } catch (error) {
      console.error('Error finding student by code:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findByStudentCodeAndSchoolId(studentCode, schoolId) {
    const db = await getDbConnection();
    try {
      const student = await db.get('SELECT * FROM students_local WHERE student_code = ? AND school_id = ?', [studentCode, schoolId]);
      return student;
    } catch (error) {
      console.error('Error finding student by student code and school ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  static async update(id, studentData) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'UPDATE students_local SET class_id = ?, first_name = ?, last_name = ?, status = ?, enrolled_at = ?, is_deleted = ?, updated_at = ? WHERE id = ?',
        [studentData.class_id, studentData.first_name, studentData.last_name, studentData.status, studentData.enrolled_at, studentData.is_deleted, now, id]
      );
      
      const updatedStudent = await db.get('SELECT * FROM students_local WHERE id = ?', [id]);
      if (updatedStudent) {
        await ImprovedSyncService.trackChange(db, 'students_local', id, 'update', updatedStudent);
      }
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
    const now = new Date().toISOString();
    
    try {
      await db.run('UPDATE students_local SET is_deleted = 1, updated_at = ? WHERE id = ?', [now, id]);
      await ImprovedSyncService.trackChange(db, 'students_local', id, 'delete', { id });
    } catch (error) {
      console.error('Error deleting student:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default Student;