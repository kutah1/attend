import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { syncService } from '../services/syncService';
import ErrorHandler from '../utils/errorHandler';
import useAuthStore from './authStore';

const useAttendanceStore = create((set, get) => ({
  // State
  classAttendance: {}, // Cached attendance records by class
  selectedDate: new Date().toISOString().split('T')[0],
  isLoading: false,
  error: null,
  
  // Actions
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  clearError: () => set({ error: null }),
  setSelectedDate: (date) => set({ selectedDate: date }),

  // Load attendance records for a specific class and date
  loadClassAttendance: async (classId, date) => {
    set({ isLoading: true, error: null });
    
    try {
      const records = await db.attendance
        .where(['class_id', 'date'])
        .equals([classId, date])
        .and(record => !record.is_deleted)
        .toArray();

      set(state => ({
        classAttendance: {
          ...state.classAttendance,
          [classId]: {
            ...state.classAttendance[classId],
            [date]: records
          }
        }
      }));

      return records;
    } catch (error) {
      const handledError = ErrorHandler.handleDatabaseError(error);
      set({ error: handledError });
      throw handledError;
    } finally {
      set({ isLoading: false });
    }
  },

  // Mark attendance for multiple students
  markBulkAttendance: async (classId, date, attendanceData) => {
    set({ isLoading: true, error: null });
    const { schoolId } = useAuthStore.getState();
    
    try {
      // Prepare bulk attendance records
      const now = new Date().toISOString();
      const records = attendanceData.map(data => ({
        id: uuidv4(),
        school_id: schoolId,
        class_id: classId,
        student_code: data.studentCode,
        teacher_code: data.teacherCode,
        date: date,
        status: data.status,
        notes: data.notes || '',
        local_updated_at: now,
        server_updated_at: null,
        approved_by: null,
        conflict_version: 0,
        is_deleted: false
      }));

      // Save to local DB
      await db.attendance.bulkPut(records);

      // Queue for sync
      await db.attendance_queue_local.add({
        id: uuidv4(),
        school_id: schoolId,
        teacher_code: attendanceData[0].teacherCode,
        date: date,
        payload: JSON.stringify(attendanceData),
        is_synced: false,
        sync_attempt_count: 0,
        created_at: now,
        updated_at: now
      });

      // Update state
      set(state => ({
        classAttendance: {
          ...state.classAttendance,
          [classId]: {
            ...state.classAttendance[classId],
            [date]: records
          }
        }
      }));

      // Trigger sync
      syncService.sync();

      return records;
    } catch (error) {
      const handledError = ErrorHandler.handleDatabaseError(error);
      set({ error: handledError });
      throw handledError;
    } finally {
      set({ isLoading: false });
    }
  },

  // Update a single attendance record
  updateAttendance: async (recordId, updates) => {
    set({ isLoading: true, error: null });
    
    try {
      const record = await db.attendance.get(recordId);
      if (!record) {
        throw new Error('Attendance record not found');
      }

      const updatedRecord = {
        ...record,
        ...updates,
        local_updated_at: new Date().toISOString(),
        conflict_version: record.conflict_version + 1
      };

      await db.attendance.put(updatedRecord);

      // Queue for sync
      await db.attendance_queue_local.add({
        id: uuidv4(),
        school_id: record.school_id,
        teacher_code: record.teacher_code,
        date: record.date,
        payload: JSON.stringify([{
          student_code: record.student_code,
          ...updates
        }]),
        is_synced: false,
        sync_attempt_count: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      // Update state
      set(state => ({
        classAttendance: {
          ...state.classAttendance,
          [record.class_id]: {
            ...state.classAttendance[record.class_id],
            [record.date]: state.classAttendance[record.class_id][record.date].map(r => 
              r.id === recordId ? updatedRecord : r
            )
          }
        }
      }));

      // Trigger sync
      syncService.sync();

      return updatedRecord;
    } catch (error) {
      const handledError = ErrorHandler.handleDatabaseError(error);
      set({ error: handledError });
      throw handledError;
    } finally {
      set({ isLoading: false });
    }
  },

  // Get attendance statistics for a class
  getClassStats: async (classId, startDate, endDate) => {
    try {
      const records = await db.attendance
        .where('class_id')
        .equals(classId)
        .and(record => {
          const recordDate = new Date(record.date);
          return recordDate >= new Date(startDate) && 
                 recordDate <= new Date(endDate) &&
                 !record.is_deleted;
        })
        .toArray();

      const stats = {
        total: records.length,
        present: records.filter(r => r.status === 'present').length,
        absent: records.filter(r => r.status === 'absent').length,
        late: records.filter(r => r.status === 'late').length,
        excused: records.filter(r => r.status === 'excused').length
      };

      return stats;
    } catch (error) {
      const handledError = ErrorHandler.handleDatabaseError(error);
      set({ error: handledError });
      throw handledError;
    }
  }
}));

export default useAttendanceStore;