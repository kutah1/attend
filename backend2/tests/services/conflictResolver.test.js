import { jest, describe, beforeEach, afterEach, it, expect } from '@jest/globals';
import ConflictResolver from '../../services/conflictResolver.js';
import SupabaseService from '../../services/supabaseService.js';
import { getDbConnection } from '../../config/db.js';
import { v4 as uuidv4 } from 'uuid';



describe('ConflictResolver', () => {
  let db;

  beforeEach(async () => {
    db = await getDbConnection();
    await db.run('DELETE FROM attendance');
  });

  afterEach(async () => {
    await db.close();
  });
  
  describe('resolveAttendanceConflict', () => {
    it('should resolve with no conflict if no existing record', async () => {
      const attendanceData = {
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'present',
        local_updated_at: '2025-09-20T10:00:00Z',
        school_id: uuidv4()
      };
      
      const result = await ConflictResolver.resolveAttendanceConflict(attendanceData);
      
      expect(result.conflict).toBe(false);
      expect(result.record).toEqual(attendanceData);
    });
    
    it('should detect a conflict if local record is more recent', async () => {
      const db = await getDbConnection();
      const localRecord = {
        id: uuidv4(),
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'absent',
        updated_at: '2025-09-20T11:00:00Z'
      };
      await db.run('INSERT INTO attendance (id, student_code, teacher_code, date, status, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [localRecord.id, localRecord.student_code, localRecord.teacher_code, localRecord.date, localRecord.status, localRecord.updated_at]);
      
      const attendanceData = {
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'present',
        local_updated_at: '2025-09-20T10:00:00Z',
        school_id: uuidv4()
      };
      
      const result = await ConflictResolver.resolveAttendanceConflict(attendanceData);
      
      expect(result.conflict).toBe(true);
      expect(result.current.status).toEqual('absent');
    });
    
    it('should resolve with no conflict if new record is more recent', async () => {
        const db = await getDbConnection();
        const attendanceData = {
            student_code: 'STU-001',
            teacher_code: 'TCHR-001',
            date: '2025-09-20',
            status: 'present',
            local_updated_at: '2025-09-20T10:00:00Z',
            school_id: uuidv4()
        };
        const existingRecord = {
            id: uuidv4(),
            student_code: 'STU-001',
            teacher_code: 'TCHR-001',
            date: '2025-09-20',
            status: 'absent',
            local_updated_at: '2025-09-20T09:00:00Z',
            school_id: attendanceData.school_id
        };
        await db.run('INSERT INTO attendance (id, student_code, teacher_code, date, status, local_updated_at, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [existingRecord.id, existingRecord.student_code, existingRecord.teacher_code, existingRecord.date, existingRecord.status, existingRecord.local_updated_at, existingRecord.school_id]);

        const result = await ConflictResolver.resolveAttendanceConflict(attendanceData);

        expect(result.conflict).toBe(false);
        expect(result.record).toEqual(attendanceData);
    });
  });
  
  describe('syncToCloud', () => {
    it('should sync school data to cloud', async () => {
      const schoolData = {
        id: uuidv4(),
        name: 'Test School',
        plan_code: 'free'
      };
      
      const syncSchoolSpy = jest.spyOn(SupabaseService, 'syncSchool').mockResolvedValue(schoolData);
      
      const result = await ConflictResolver.syncToCloud('school', schoolData);
      
      expect(result.success).toBe(true);
      expect(result.data).toEqual(schoolData);
      expect(syncSchoolSpy).toHaveBeenCalledWith(schoolData);
    });
    
    it('should sync attendance data to cloud with conflict resolution', async () => {
      const attendanceData = {
        id: uuidv4(),
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'present',
        updated_at: '2025-09-20T10:00:00Z'
      };
      
      const syncAttendanceSpy = jest.spyOn(SupabaseService, 'syncAttendance').mockResolvedValue({ 
        conflict: false, 
        data: attendanceData 
      });
      
      const result = await ConflictResolver.syncToCloud('attendance', attendanceData);
      
      expect(result.success).toBe(true);
      expect(syncAttendanceSpy).toHaveBeenCalled();
    });
    
    it('should handle cloud conflicts during attendance sync', async () => {
      const attendanceData = {
        id: uuidv4(),
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'present',
        updated_at: '2025-09-20T10:00:00Z'
      };
      
      const cloudConflict = {
        conflict: true,
        current: {
          status: 'absent',
          local_updated_at: '2025-09-20T11:00:00Z'
        }
      };
      
      const syncAttendanceSpy = jest.spyOn(SupabaseService, 'syncAttendance').mockResolvedValue(cloudConflict);
      
      const result = await ConflictResolver.syncToCloud('attendance', attendanceData);
      
      expect(result.success).toBe(false);
      expect(result.conflict).toBe(true);
      expect(result.current).toEqual(cloudConflict.current);
      expect(syncAttendanceSpy).toHaveBeenCalled();
    });
    
    it('should handle errors during sync', async () => {
      const studentData = {
        id: uuidv4(),
        student_code: 'STU-001',
        class_id: 'CLASS-001'
      };
      
      const syncStudentSpy = jest.spyOn(SupabaseService, 'syncStudent').mockRejectedValue(new Error('Test error'));
      
      const result = await ConflictResolver.syncToCloud('student', studentData);
      
      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error');
      expect(syncStudentSpy).toHaveBeenCalledWith(studentData);
    });
  });
});