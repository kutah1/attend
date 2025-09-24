import ConflictResolver from '../../services/conflictResolver.js';
import SupabaseService from '../../services/supabaseService.js';
import { getDbConnection } from '../../config/db.js';
import { v4 as uuidv4 } from 'uuid';

// Mock the dependencies
jest.mock('../../services/supabaseService.js');
jest.mock('../../config/db.js');

describe('ConflictResolver', () => {
  let mockDb;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock database connection and operations
    mockDb = {
      get: jest.fn(),
      run: jest.fn(),
      all: jest.fn(),
      close: jest.fn()
    };
    
    getDbConnection.mockResolvedValue(mockDb);
  });
  
  describe('resolveAttendanceConflict', () => {
    it('should resolve with no conflict if no existing record', async () => {
      // No existing record
      mockDb.get.mockResolvedValue(null);
      
      const attendanceData = {
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'present',
        local_updated_at: '2025-09-20T10:00:00Z'
      };
      
      const result = await ConflictResolver.resolveAttendanceConflict(attendanceData);
      
      expect(result.conflict).toBe(false);
      expect(result.record).toEqual(attendanceData);
      expect(mockDb.get).toHaveBeenCalledWith(
        'SELECT * FROM attendance WHERE student_code = ? AND date = ?',
        ['STU-001', '2025-09-20']
      );
    });
    
    it('should detect a conflict if local record is more recent', async () => {
      // Existing record with newer timestamp
      const localRecord = {
        id: uuidv4(),
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'absent',
        updated_at: '2025-09-20T11:00:00Z'
      };
      
      mockDb.get.mockResolvedValue(localRecord);
      
      const attendanceData = {
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'present',
        local_updated_at: '2025-09-20T10:00:00Z'
      };
      
      const result = await ConflictResolver.resolveAttendanceConflict(attendanceData);
      
      expect(result.conflict).toBe(true);
      expect(result.current).toEqual({
        status: 'absent',
        local_updated_at: '2025-09-20T11:00:00Z'
      });
    });
    
    it('should resolve with no conflict if new record is more recent', async () => {
      // Existing record with older timestamp
      const localRecord = {
        id: uuidv4(),
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'absent',
        updated_at: '2025-09-20T09:00:00Z'
      };
      
      mockDb.get.mockResolvedValue(localRecord);
      
      const attendanceData = {
        student_code: 'STU-001',
        teacher_code: 'TCHR-001',
        date: '2025-09-20',
        status: 'present',
        local_updated_at: '2025-09-20T10:00:00Z'
      };
      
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
      
      SupabaseService.syncSchool.mockResolvedValue(schoolData);
      
      const result = await ConflictResolver.syncToCloud('school', schoolData);
      
      expect(result.success).toBe(true);
      expect(result.data).toEqual(schoolData);
      expect(SupabaseService.syncSchool).toHaveBeenCalledWith(schoolData);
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
      
      // Mock no local conflict
      mockDb.get.mockResolvedValue(null);
      
      // Mock Supabase sync with no conflict
      SupabaseService.syncAttendance.mockResolvedValue({ 
        conflict: false, 
        data: attendanceData 
      });
      
      const result = await ConflictResolver.syncToCloud('attendance', attendanceData);
      
      expect(result.success).toBe(true);
      expect(SupabaseService.syncAttendance).toHaveBeenCalled();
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
      
      // Mock no local conflict
      mockDb.get.mockResolvedValue(null);
      
      // Mock Supabase sync with conflict
      const cloudConflict = {
        conflict: true,
        current: {
          status: 'absent',
          local_updated_at: '2025-09-20T11:00:00Z'
        }
      };
      
      SupabaseService.syncAttendance.mockResolvedValue(cloudConflict);
      
      const result = await ConflictResolver.syncToCloud('attendance', attendanceData);
      
      expect(result.success).toBe(false);
      expect(result.conflict).toBe(true);
      expect(result.current).toEqual(cloudConflict.current);
      expect(SupabaseService.syncAttendance).toHaveBeenCalled();
    });
    
    it('should handle errors during sync', async () => {
      const studentData = {
        id: uuidv4(),
        student_code: 'STU-001',
        class_id: 'CLASS-001'
      };
      
      SupabaseService.syncStudent.mockRejectedValue(new Error('Test error'));
      
      const result = await ConflictResolver.syncToCloud('student', studentData);
      
      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error');
      expect(SupabaseService.syncStudent).toHaveBeenCalledWith(studentData);
    });
  });
});