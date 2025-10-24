import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ImprovedSyncService from '../services/improvedSyncService.js';

class Teacher {
  static async create(teacherData) {
    const db = await getDbConnection();
    const id = uuidv4();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'INSERT INTO teachers_local (id, teacher_code, school_id, first_name, last_name, email, password_hash, role, approved, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          id, 
          teacherData.teacher_code, 
          teacherData.school_id,
          teacherData.first_name,
          teacherData.last_name,
          teacherData.email,
          teacherData.password_hash,
          teacherData.role || 'teacher',
          teacherData.approved || 0,
          0,
          now,
          now
        ]
      );
      
      const teacher = await db.get('SELECT * FROM teachers_local WHERE id = ?', [id]);
      if (teacher) {
        await ImprovedSyncService.trackChange(db, 'teachers_local', id, 'insert', teacher);
      }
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
        teachers = await db.all('SELECT * FROM teachers_local WHERE school_id = ?', [schoolId]);
      } else {
        teachers = await db.all('SELECT * FROM teachers_local');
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
      const teacher = await db.get('SELECT * FROM teachers_local WHERE id = ?', [id]);
      return teacher;
    } catch (error) {
      console.error('Error finding teacher by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findByTeacherCodeAndSchoolId(teacherCode, schoolId) {
    const db = await getDbConnection();
    try {
      const teacher = await db.get('SELECT * FROM teachers_local WHERE teacher_code = ? AND school_id = ?', [teacherCode, schoolId]);
      return teacher;
    } catch (error) {
      console.error('Error finding teacher by teacher code and school ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async approve(id) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      await db.run('UPDATE teachers_local SET approved = 1, updated_at = ? WHERE id = ?', [now, id]);
      const teacher = await db.get('SELECT * FROM teachers_local WHERE id = ?', [id]);
      if (teacher) {
        await ImprovedSyncService.trackChange(db, 'teachers_local', id, 'update', teacher);
      }
      return teacher;
    } catch (error) {
      console.error('Error approving teacher:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  static async update(id, teacherData) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      await db.run(
        'UPDATE teachers_local SET first_name = ?, last_name = ?, role = ?, approved = ?, is_deleted = ?, updated_at = ? WHERE id = ?',
        [teacherData.first_name, teacherData.last_name, teacherData.role, teacherData.approved, teacherData.is_deleted, now, id]
      );
      
      const updatedTeacher = await db.get('SELECT * FROM teachers_local WHERE id = ?', [id]);
      if (updatedTeacher) {
        await ImprovedSyncService.trackChange(db, 'teachers_local', id, 'update', updatedTeacher);
      }
      return updatedTeacher;
    } catch (error) {
      console.error('Error updating teacher:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      await db.run('UPDATE teachers_local SET is_deleted = 1, updated_at = ? WHERE id = ?', [now, id]);
      await ImprovedSyncService.trackChange(db, 'teachers_local', id, 'delete', { id });
    } catch (error) {
      console.error('Error deleting teacher:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findByResetToken(token) {
    const db = await getDbConnection();
    try {
      const teacher = await db.get('SELECT * FROM teachers_local WHERE reset_token = ? AND reset_token_expires > ?', [token, Date.now()]);
      return teacher;
    } catch (error) {
      console.error('Error finding teacher by reset token:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findByEmail(email) {
    const db = await getDbConnection();
    try {
      const teacher = await db.get('SELECT * FROM teachers_local WHERE email = ?', [email]);
      return teacher;
    } catch (error) {
      console.error('Error finding teacher by email:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async updateResetToken(id, resetToken, resetTokenExpires) {
    const db = await getDbConnection();
    try {
      await db.run(
        'UPDATE teachers_local SET reset_token = ?, reset_token_expires = ? WHERE id = ?',
        [resetToken, resetTokenExpires, id]
      );
      const updatedTeacher = await db.get('SELECT * FROM teachers_local WHERE id = ?', [id]);
      if (updatedTeacher) {
        await ImprovedSyncService.trackChange(db, 'teachers_local', id, 'update', updatedTeacher);
      }
    } catch (error) {
      console.error('Error updating reset token:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default Teacher;