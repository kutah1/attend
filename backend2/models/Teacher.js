import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';

class Teacher {
  static async create(teacherData) {
    const db = await getDbConnection();
    const id = uuidv4();
    
    try {
      // Generate a unique teacher code using a transaction to prevent race conditions
      let teacherCode = null;
      
      // Start a transaction to ensure atomicity
      await db.run('BEGIN TRANSACTION');
      
      try {
        // Generate a school-specific prefix (first 3 letters of school name, or "SCH" if not available)
        let schoolPrefix = 'SCH';
        
        if (teacherData.school_id) {
          const school = await db.get('SELECT name FROM schools WHERE id = ?', [teacherData.school_id]);
          if (school && school.name) {
            schoolPrefix = school.name.substring(0, 3).toUpperCase();
          }
        }
        
        // Add a unique timestamp to ensure uniqueness
        const timestamp = new Date().getTime().toString().substring(8);
        
        // Get the highest teacher code with the same school prefix
        const highestCode = await db.get(
          `SELECT teacher_code FROM teachers WHERE school_id = ? AND teacher_code LIKE '${schoolPrefix}-%' ORDER BY teacher_code DESC LIMIT 1`,
          [teacherData.school_id]
        );
        
        // Generate a new unique code
        if (highestCode && highestCode.teacher_code) {
          const match = highestCode.teacher_code.match(new RegExp(`${schoolPrefix}-(\\d+)`));
          if (match && match[1]) {
            const num = parseInt(match[1], 10) + 1;
            teacherCode = `${schoolPrefix}-${String(num).padStart(4, '0')}-${timestamp}`;
          } else {
            // Fallback if the pattern doesn't match
            teacherCode = `${schoolPrefix}-0001-${timestamp}`;
          }
        } else {
          // First teacher with this prefix
          teacherCode = `${schoolPrefix}-0001-${timestamp}`;
        }
        
        // Insert with the generated code
        await db.run(
          'INSERT INTO teachers (id, teacher_code, role, school_id, approved, full_name, email, phone, department, user_id, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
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
            teacherData.user_id,
            teacherData.password_hash,
            new Date().toISOString()
          ]
        );
        
        // Commit transaction
        await db.run('COMMIT');
      } catch (error) {
        // Rollback on any error
        await db.run('ROLLBACK');
        
        // If it's a UNIQUE constraint error on teacher_code, retry with timestamp suffix
        if (error.code === 'SQLITE_CONSTRAINT' && error.message.includes('UNIQUE constraint failed: teachers.teacher_code')) {
          // If we already tried with a timestamp suffix, give up
          if (teacherData.timestamp_suffix) {
            throw new Error('Failed to generate a unique teacher code after multiple attempts');
          }
          
          // Otherwise retry with timestamp suffix for guaranteed uniqueness
          return Teacher.create({...teacherData, timestamp_suffix: true});
        }
        
        throw error;
      }
      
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
  static async update(id, teacherData) {
    const db = await getDbConnection();
    
    try {
      await db.run(
        'UPDATE teachers SET full_name = ?, email = ?, phone = ?, department = ? WHERE id = ?',
        [teacherData.full_name, teacherData.email, teacherData.phone, teacherData.department, id]
      );
      
      const updatedTeacher = await db.get('SELECT * FROM teachers WHERE id = ?', [id]);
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
    
    try {
      await db.run('DELETE FROM teachers WHERE id = ?', [id]);
    } catch (error) {
      console.error('Error deleting teacher:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async updateResetToken(id, resetToken, resetTokenExpires) {
    const db = await getDbConnection();
    try {
      await db.run(
        'UPDATE teachers SET reset_token = ?, reset_token_expires = ? WHERE id = ?',
        [resetToken, resetTokenExpires, id]
      );
    } finally {
      await db.close();
    }
  }

  static async findByResetToken(resetToken) {
    const db = await getDbConnection();
    try {
      const teacher = await db.get('SELECT * FROM teachers WHERE reset_token = ?', [resetToken]);
      return teacher;
    } finally {
      await db.close();
    }
  }
}

export default Teacher;