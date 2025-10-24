import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import ConflictResolver from '../services/conflictResolver.js';
import AuditService from '../services/auditService.js';
import GamificationService from '../services/GamificationService.js';
import TrackingService from '../services/trackingService.js';

class Attendance {
  static async markAttendance(attendanceData) {
    // Validate required fields
    if (!attendanceData.student_code || !attendanceData.school_id || !attendanceData.date || !attendanceData.status) {
      console.error('Missing required fields for attendance:', attendanceData);
      throw new Error('Missing required fields: student_code, school_id, date, and status are required');
    }

    // Validate date format and range
    const attendanceDate = new Date(attendanceData.date);
    if (isNaN(attendanceDate.getTime())) {
      throw new Error('Invalid date format. Please use YYYY-MM-DD format');
    }

    // Validate date is not in future
    const currentDate = new Date();
    if (attendanceDate > currentDate) {
      throw new Error('Cannot mark attendance for future dates');
    }

    // Validate date is not too old (e.g., more than 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    if (attendanceDate < thirtyDaysAgo) {
      throw new Error('Cannot mark attendance for dates older than 30 days');
    }

    // Validate status
    const validStatuses = ['present', 'absent', 'late', 'excused'];
    if (!validStatuses.includes(attendanceData.status)) {
      throw new Error('Invalid attendance status. Must be one of: present, absent, late, excused');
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
         JOIN students_local s ON a.student_code = s.student_code
         WHERE a.student_code = ? AND a.date = ? AND s.school_id = ?`,
        [attendanceData.student_code, attendanceData.date, attendanceData.school_id]
      );
      

      
      let resultRecord;
      const now = new Date().toISOString();

      // Handle conflict resolution if needed
      if (existingRecord) {
        // Check for conflicts
        const resolution = await ConflictResolver.resolveAttendanceConflict({
          ...attendanceData,
          id: existingRecord.id,
          local_updated_at: attendanceData.local_updated_at || now,
          server_updated_at: existingRecord.server_updated_at,
          conflict_version: existingRecord.conflict_version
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
          'UPDATE attendance SET status = ?, teacher_code = ?, local_updated_at = ?, server_updated_at = ?, approved_by = ?, conflict_version = ?, is_deleted = ?, updated_at = ?, notes = ? WHERE id = ?',
          [
            attendanceData.status,
            attendanceData.teacher_code,
            attendanceData.local_updated_at || now,
            now, // server_updated_at
            attendanceData.approved_by || existingRecord.approved_by,
            (existingRecord.conflict_version || 0) + 1,
            attendanceData.is_deleted || 0,
            now,
            attendanceData.notes,
            existingRecord.id
          ]
        );        
        resultRecord = await db.get('SELECT * FROM attendance WHERE id = ?', [existingRecord.id]);
        
        // Sync to cloud
        await ConflictResolver.syncToCloud('attendance', {
          ...resultRecord,
          school_id: attendanceData.school_id,
          class_id: attendanceData.class_id
        });
        if (resultRecord) {
          await TrackingService.trackChange('attendance', resultRecord.id, 'update', resultRecord);
        }
        
      } else {
        await db.run(
          'INSERT INTO attendance (id, school_id, class_id, student_code, teacher_code, date, status, notes, local_updated_at, server_updated_at, approved_by, conflict_version, is_deleted, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            id,
            attendanceData.school_id,
            attendanceData.class_id,
            attendanceData.student_code,
            attendanceData.teacher_code,
            attendanceData.date,
            attendanceData.status,
            attendanceData.notes,
            attendanceData.local_updated_at || now,
            now, // server_updated_at
            attendanceData.approved_by || null,
            0,
            0,
            now
          ]
        );
        
        resultRecord = await db.get('SELECT * FROM attendance WHERE id = ?', [id]);
        
        // Sync to cloud
        await ConflictResolver.syncToCloud('attendance', {
          ...resultRecord,
          school_id: attendanceData.school_id,
          class_id: attendanceData.class_id
        });
        if (resultRecord) {
          await TrackingService.trackChange('attendance', resultRecord.id, 'insert', resultRecord);
        }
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
        SELECT a.* 
        FROM attendance a
        JOIN students_local s ON a.student_code = s.student_code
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
      const now = new Date().toISOString();
      
      try {
        await db.run(
          'UPDATE attendance SET status = ?, teacher_code = ?, date = ?, notes = ?, local_updated_at = ?, server_updated_at = ?, approved_by = ?, conflict_version = ?, is_deleted = ?, updated_at = ? WHERE id = ?',
          [
            attendanceData.status,
            attendanceData.teacher_code,
            attendanceData.date,
            attendanceData.notes,
            attendanceData.local_updated_at || now,
            now, // server_updated_at
            attendanceData.approved_by,
            attendanceData.conflict_version,
            attendanceData.is_deleted,
            now,
            id
          ]
        );
        
      
        
      const updatedAttendance = await db.get('SELECT * FROM attendance WHERE id = ?', [id]);
        
      if (updatedAttendance) {
        
        await TrackingService.trackChange('attendance', id, 'update', updatedAttendance);
        
      }
        
      return updatedAttendance;      } catch (error) {
      console.error('Error updating attendance:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async delete(id) {
    const db = await getDbConnection();
    const now = new Date().toISOString();
    
    try {
      await db.run('UPDATE attendance SET is_deleted = 1, updated_at = ? WHERE id = ?', [now, id]);
      await TrackingService.trackChange('attendance', id, 'delete');
    } catch (error) {
      console.error('Error deleting attendance:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async findById(id) {
    const db = await getDbConnection();
    try {
      const record = await db.get('SELECT * FROM attendance WHERE id = ?', [id]);
      return record;
    } catch (error) {
      console.error('Error finding attendance record by ID:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default Attendance;