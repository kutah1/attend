import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';

class Teacher {
  static async create(teacherData) {
    const db = await getDbConnection();
    const id = uuidv4();
    
    // Generate a unique teacher code (e.g., TCHR-001)
    const teacherCount = await db.get(
      'SELECT COUNT(*) as count FROM teachers WHERE school_id = ?', 
      [teacherData.school_id]
    );
    const teacherCode = `TCHR-${String(teacherCount.count + 1).padStart(3, '0')}`;
    
    try {
      await db.run(
        'INSERT INTO teachers (id, teacher_code, role, school_id, approved, full_name, email, phone, department, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          id, 
          teacherCode, 
          teacherData.role || 'teacher', 
          teacherData.school_id, 
          false,
          teacherData.full_name || null,
          teacherData.email || null,
          teacherData.phone || null,
          teacherData.department || null,
          teacherData.user_id, // ADDED THIS
          new Date().toISOString() // ADDED THIS
        ]
      );
      
      const teacher = await db.get('SELECT * FROM teachers WHERE id = ?', [id]);
      return teacher;
    } catch (error) {
      console.error('Error creating teacher:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findAll(schoolId) {
    const db = await getDbConnection();
    
    try {
      let teachers;
      if (schoolId) {
        teachers = await db.all('SELECT * FROM teachers WHERE school_id = ?', [schoolId]);
      } else {
        teachers = await db.all('SELECT * FROM teachers');
      }
      return teachers;
    } catch (error) {
      console.error('Error finding teachers:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async findById(id) {
    const db = await getDbConnection();
    
    try {
      const teacher = await db.get('SELECT * FROM teachers WHERE id = ?', [id]);
      return teacher;
    } catch (error) {
      console.error('Error finding teacher by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async approve(id) {
    const db = await getDbConnection();
    
    try {
      await db.run('UPDATE teachers SET approved = true WHERE id = ?', [id]);
      const teacher = await db.get('SELECT * FROM teachers WHERE id = ?', [id]);
      return teacher;
    } catch (error) {
      console.error('Error approving teacher:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default Teacher;