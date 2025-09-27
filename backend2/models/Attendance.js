import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ConflictResolver from '../services/conflictResolver.js';
import AuditService from '../services/auditService.js';
import GamificationService from '../services/GamificationService.js';

class Attendance {
  static async markAttendance(attendanceData) {
    // Validate required fields
    if (!attendanceData.student_code || !attendanceData.school_id || !attendanceData.date) {
      console.error('Missing required fields for attendance:', attendanceData);
      throw new Error('Missing required fields: student_code, school_id, and date are required');
    }

    const db = await getDbConnection();
    const id = uuidv4();
    console.log('Marking attendance:', {
      student_code: attendanceData.student_code,
      school_id: attendanceData.school_id,
      class_id: attendanceData.class_id,
      date: attendanceData.date
    });
    
    try {
      // Check if there's an existing record for this student on this date
      const existingRecord = await db.get(
        `SELECT a.* FROM attendance a
         JOIN students s ON a.student_code = s.student_code
         WHERE a.student_code = ? AND a.date = ? AND s.school_id = ?`,
        [attendanceData.student_code, attendanceData.date, attendanceData.school_id]
      );
      
      // Add timestamps for conflict resolution
      attendanceData.local_updated_at = new Date().toISOString();
      
      let resultRecord;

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
          'UPDATE attendance SET status = ?, teacher_code = ?, local_updated_at = ?, updated_at = ?, notes = ? WHERE id = ?',
          [attendanceData.status, attendanceData.teacher_code, attendanceData.local_updated_at, new Date().toISOString(), attendanceData.notes, existingRecord.id]
        );        
        resultRecord = await db.get('SELECT * FROM attendance WHERE id = ?', [existingRecord.id]);
        
        // Sync to cloud
        await ConflictResolver.syncToCloud('attendance', {
          ...resultRecord,
          school_id: attendanceData.school_id,
          class_id: attendanceData.class_id
        });
        
      } else {
        await db.run(
          'INSERT INTO attendance (id, school_id, class_id, student_code, teacher_code, date, status, local_updated_at, updated_at, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            id,
            attendanceData.school_id,
            attendanceData.class_id,
            attendanceData.student_code,
            attendanceData.teacher_code,
            attendanceData.date,
            attendanceData.status,
            attendanceData.local_updated_at,
            new Date().toISOString(),
            attendanceData.notes
          ]
        );
        
        resultRecord = await db.get('SELECT * FROM attendance WHERE id = ?', [id]);
        
        // Sync to cloud
        await ConflictResolver.syncToCloud('attendance', {
          ...resultRecord,
          school_id: attendanceData.school_id,
          class_id: attendanceData.class_id
        });
      }

      // Trigger gamification updates
      if (resultRecord) {
        GamificationService.getTeacherLeaderboard(attendanceData.school_id).catch(console.error); // Recalculate and save
        GamificationService.getClassCharts(attendanceData.class_id).catch(console.error); // Recalculate and save
      }
      
      return resultRecord;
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
      
            // Add school_id filter - use school_id from students table
            if (filters.school_id) {
              whereConditions.push('s.school_id = ?');
              params.push(filters.school_id);
            }
      
            if (whereConditions.length > 0) {
              query += ' WHERE ' + whereConditions.join(' AND ');
            }      
      console.log('Executing attendance query:', query, 'with params:', params);
      const attendance = await db.all(query, params);
      console.log(`Retrieved ${attendance.length} attendance records`);      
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