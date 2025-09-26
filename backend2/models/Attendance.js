import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ConflictResolver from '../services/conflictResolver.js';
import AuditService from '../services/auditService.js';

class Attendance {
  static async markAttendance(attendanceData) {
    const db = await getDbConnection();
    const id = uuidv4();
    
    try {
      // Check if there's an existing record for this student on this date
      const existingRecord = await db.get(
        'SELECT * FROM attendance WHERE student_code = ? AND date = ?',
        [attendanceData.student_code, attendanceData.date]
      );
      
            // Add timestamps for conflict resolution
            attendanceData.local_updated_at = new Date().toISOString();
      
            // Handle conflict resolution if needed
            if (existingRecord) {
              // Check for conflicts
              const resolution = await ConflictResolver.resolveAttendanceConflict({
                ...attendanceData,
                id: existingRecord.id
              });
      
              if (resolution.conflict) {
                // Return conflict data
                return {
                  conflict: true,
                  current: resolution.current
                };
              }
      
              // Save old record to audit log before updating
              await AuditService.log({
                school_id: attendanceData.school_id,
                actor: attendanceData.actor, // Corrected actor
                action: 'UPDATE_ATTENDANCE',
                details: {
                  old_record: existingRecord,
                  new_status: attendanceData.status
                }
              });
      
              await db.run(
                'UPDATE attendance SET status = ?, teacher_code = ?, local_updated_at = ?, notes = ? WHERE id = ?',
                [attendanceData.status, attendanceData.teacher_code, attendanceData.local_updated_at, attendanceData.notes, existingRecord.id]
              );        
        const updatedRecord = await db.get('SELECT * FROM attendance WHERE id = ?', [existingRecord.id]);
        
        // Sync to cloud
        await ConflictResolver.syncToCloud('attendance', {
          ...updatedRecord,
          school_id: attendanceData.school_id,
          class_id: attendanceData.class_id
        });
        
        return updatedRecord;
      } else {
        await db.run(
          'INSERT INTO attendance (id, student_code, teacher_code, date, status, local_updated_at, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [
            id,
            attendanceData.student_code,
            attendanceData.teacher_code,
            attendanceData.date,
            attendanceData.status,
            attendanceData.local_updated_at, // Corrected to local_updated_at
            attendanceData.notes
          ]
        );
        
        const newRecord = await db.get('SELECT * FROM attendance WHERE id = ?', [id]);
        
        // Sync to cloud
        await ConflictResolver.syncToCloud('attendance', {
          ...newRecord,
          school_id: attendanceData.school_id,
          class_id: attendanceData.class_id
        });
        
        return newRecord;
      }
    } catch (error) {
      console.error('Error marking attendance:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
    
  static async getAttendance(filters) {
    const db = await getDbConnection();
    
    try {
      let query = `
        SELECT a.*, s.class_id 
        FROM attendance a
        JOIN students s ON a.student_code = s.student_code
      `;
      
      const whereConditions = [];
      const params = [];
      
      if (filters.class_id) {
        whereConditions.push('s.class_id = ?');
        params.push(filters.class_id);
      }
      
      if (filters.date) {
        whereConditions.push('a.date = ?');
        params.push(filters.date);
      }
      
            if (filters.student_code) {
              whereConditions.push('a.student_code = ?');
              params.push(filters.student_code);
            }
      
            // Add school_id filter
            if (filters.school_id) {
              whereConditions.push('a.school_id = ?');
              params.push(filters.school_id);
            }
      
            if (whereConditions.length > 0) {
              query += ' WHERE ' + whereConditions.join(' AND ');
            }      
      const attendance = await db.all(query, params);
      return attendance;
    } catch (error) {
      console.error('Error getting attendance:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  static async update(id, attendanceData) {
    const db = await getDbConnection();
    
    try {
      await db.run(
        'UPDATE attendance SET status = ?, teacher_code = ?, date = ?, notes = ? WHERE id = ?',
        [attendanceData.status, attendanceData.teacher_code, attendanceData.date, attendanceData.notes, id]
      );
      
      const updatedAttendance = await db.get('SELECT * FROM attendance WHERE id = ?', [id]);
      return updatedAttendance;
    } catch (error) {
      console.error('Error updating attendance:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    
    try {
      await db.run('DELETE FROM attendance WHERE id = ?', [id]);
    } catch (error) {
      console.error('Error deleting attendance:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default Attendance;