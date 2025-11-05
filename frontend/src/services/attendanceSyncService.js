import { db } from '../db';
import { supabase } from '../utils/supabaseClient';
import { toast } from 'sonner';
import useAttendanceStore from '../stores/attendanceStore';

class AttendanceSyncService {
  async syncAttendance() {
    try {
      const attendanceToSync = await db.attendance
        .where('needs_sync')
        .equals(1)
        .toArray();

      if (attendanceToSync.length === 0) return;

      // Prepare records for Supabase. Remove local-only fields.
      const recordsForSupabase = attendanceToSync.map(record => {
        const { needs_sync, student_fname, student_lname, created_at, updated_at, ...rest } = record;
        return rest;
      });

      console.log('Attempting to upsert attendance records to cloud:', recordsForSupabase);
      const { error } = await supabase.from('attendance').upsert(recordsForSupabase, { onConflict: 'student_code,date,school_id' });
      console.log('Supabase upsert error (attendance):', error);

      if (error) throw error;

      // Mark as synced in local DB
      await db.attendance.bulkUpdate(attendanceToSync.map(record => ({
        key: record.id,
        changes: { needs_sync: 0, server_updated_at: new Date().toISOString() }
      })));

      console.log(`Synced ${attendanceToSync.length} attendance records.`);
    } catch (error) {
      toast.error('Error syncing attendance:', error);
      throw error;
    }
  }

  async createAttendanceRecord(attendanceData) {
    try {
      const {
        student_id,
        class_id,
        teacher_id,
        date,
        status,
        notes,
        school_id
      } = attendanceData;

      const student = await db.students_local.get(student_id);
      const clazz = await db.classes.get(class_id);
      const teacher = await db.teachers_local.get(teacher_id);

      if (!student || !clazz || !teacher) {
        throw new Error('Could not find student, class, or teacher for attendance record.');
      }

      const newRecord = {
        student_id,
        class_id,
        teacher_id,
        date,
        status,
        notes,
        school_id,
        class_name: clazz.name,
        student_fname: student.first_name,
        student_lname: student.last_name,
        student_code: student.student_code,
        teacher_code: teacher.teacher_code,
        approved_by: null,
        is_deleted: 0,
      };

      await db.attendance.add(newRecord);

    } catch (error) {
      toast.error('Error creating attendance record:', error);
      throw error;
    }
  }

  async pullAttendance(schoolId) {
    if (!schoolId) return;

    const lastSyncTime = (await db.sync_meta.get({ table_name: 'attendance' }))?.last_sync_at || new Date(0).toISOString();

    try {
      const { data: cloudAttendance, error } = await supabase
        .from('attendance')
        .select('*')
        .eq('school_id', schoolId)
        .gt('server_updated_at', lastSyncTime);

      if (error) throw error;

      if (cloudAttendance && cloudAttendance.length > 0) {
        const localAttendanceRecords = [];
        for (const cloudRecord of cloudAttendance) {
          const student = await db.students_local.get(cloudRecord.student_id);
          localAttendanceRecords.push({
            ...cloudRecord,
            student_fname: student ? student.first_name : 'Unknown',
            student_lname: student ? student.last_name : 'Student',
            needs_sync: 0, // Mark as synced
          });
        }
        await db.attendance.bulkPut(localAttendanceRecords);
      }

      await db.sync_meta.update('attendance', { last_sync_at: new Date().toISOString() });

    } catch (error) {
      toast.error('Error pulling attendance:', error);
      throw error;
    }
  }
}

export const attendanceSyncService = new AttendanceSyncService();

export const syncAttendanceForTeacher = (teacherId) => {
  const { setAttendanceRecords, setLastSync } = useAttendanceStore.getState();

  const fetchAndSetAttendance = async () => {
    if (!teacherId) return;

    try {
      const { data: teacherAttendance, error: attendanceError } = await supabase
        .from('attendance')
        .select('class_id')
        .eq('teacher_id', teacherId)
        .limit(1000);

      if (attendanceError) throw attendanceError;

      const classIds = [...new Set(teacherAttendance.map(record => record.class_id))];

      if (classIds.length === 0) {
        setAttendanceRecords([]);
        setLastSync(new Date());
        return;
      }

      const { data, error } = await supabase
        .from('attendance')
        .select('*')
        .in('class_id', classIds);

      if (error) throw error;

      setAttendanceRecords(data);
      setLastSync(new Date());
    } catch (err) {
      console.error('Error fetching cloud attendance:', err);
    }
  };

  fetchAndSetAttendance();

  const intervalId = setInterval(fetchAndSetAttendance, 5000);

  return () => clearInterval(intervalId);
};
