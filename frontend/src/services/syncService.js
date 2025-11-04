import { db } from '../db';
import { supabase } from '../utils/supabaseClient';
import ErrorHandler from '../utils/errorHandler';
import { toast } from 'sonner';
import { BehaviorSubject } from 'rxjs';
import useStudentStore from '../stores/studentStore';
import useTeacherStore from '../stores/teacherStore';
import useApprovalStore from '../stores/approvalStore';
import useClassStore from '../stores/classStore';
import useAttendanceStore from '../stores/attendanceStore';
import useUsageCounterStore from '../stores/usageCounterStore';

// Sync status observable
export const syncStatus = new BehaviorSubject({ 
  status: 'idle', 
  progress: 0, 
  error: null 
});

const MAX_RETRIES = 3; // Maximum number of sync retry attempts

class SyncService {
  constructor() {
    this.isOnline = navigator.onLine;
    this.isSyncing = false;
    this.syncInterval = null;
    this.teacherCode = null; // Initialize teacherCode
    this.userRole = null; // Initialize userRole
    
    // Setup online/offline listeners
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
  }

  setTeacherCode(teacherCode) {
    this.teacherCode = teacherCode;
  }

  setUserRole(role) {
    this.userRole = role;
  }

  handleOnline = () => {
    this.isOnline = true;
    toast.success('Back online! Syncing data...');
    this.sync();
  };

  handleOffline = () => {
    this.isOnline = false;
    toast.error('You are offline. Changes will sync when connection is restored.');
  };

  /**
   * Main sync function that orchestrates all sync operations
   */
  async syncAll(schoolId) {
    if (!this.isOnline || this.isSyncing) return;
    this.isSyncing = true;

    try {
      syncStatus.next({ status: 'syncing', progress: 0, error: null });

      // 1. PULL latest changes from the server first
      await this.pullAllTables(schoolId);
      syncStatus.next({ status: 'syncing', progress: 25, error: null });

      // 2. PUSH local changes to the server
      await this.processQueue();
      syncStatus.next({ status: 'syncing', progress: 50, error: null });

      await Promise.all([
        this.syncStudents(),
        this.syncTeachers(),
        this.syncAttendance(),
        this.syncStagedImports(),
        this.syncUsageCounters(),
      ]);
      syncStatus.next({ status: 'syncing', progress: 75, error: null });


      // 3. CLEANUP old records
      await this.cleanupExpiredRecords();
      
      syncStatus.next({ status: 'completed', progress: 100, error: null });
      toast.success('Sync completed successfully');
    } catch (error) {
      syncStatus.next({ status: 'error', progress: 0, error: error.message });
      ErrorHandler.handle(error);
    } finally {
      this.isSyncing = false;
    }
  }

  async pullAllTables(schoolId) {
    if (!schoolId) return;

    const lastSyncTimes = new Map((await db.sync_meta.toArray()).map(m => [m.table_name, m.last_sync_at]));

    try {
      // Pull Classes
      const { data: classes, error: classesError } = await supabase
        .from('classes')
        .select('*')
        .eq('school_id', schoolId)
        .gt('updated_at', lastSyncTimes.get('classes') || new Date(0).toISOString());
      if (classesError) throw classesError;
      if (classes.length > 0) await db.classes.bulkPut(classes);
      await db.sync_meta.update('classes', { last_sync_at: new Date().toISOString() });

      // Pull Teachers
      // Fetch all teachers for the school_id, regardless of updated_at, to ensure pending teachers are always considered.
      const { data: allCloudTeachers, error: allTeachersError } = await supabase
        .from('teachers_cloud')
        .select('*')
        .eq('school_id', schoolId);
      if (allTeachersError) throw allTeachersError;

      if (allCloudTeachers && allCloudTeachers.length > 0) {
        const localTeachersMap = new Map((await db.teachers_local.where('school_id').equals(schoolId).toArray()).map(t => [t.teacher_code, t]));
        
        const mergedTeachers = allCloudTeachers.map(cloudTeacher => {
          const localTeacher = localTeachersMap.get(cloudTeacher.teacher_code);
          if (localTeacher) {
            return {
              ...localTeacher,
              ...cloudTeacher,
              first_name: localTeacher.first_name || cloudTeacher.first_name, 
              last_name: localTeacher.last_name || cloudTeacher.last_name,
              email: localTeacher.email || cloudTeacher.email,
              needs_sync: 0,
            };
          } else {
            return { ...cloudTeacher, needs_sync: 0 };
          }
        });
        console.log('[SyncService] Merged teachers before bulkPut (pullAllTables):', mergedTeachers);
        await db.teachers_local.bulkPut(mergedTeachers);
      }
      // Update sync meta for teachers_local based on the latest updated_at from all cloud teachers
      const latestTeacherUpdate = allCloudTeachers.reduce((latest, teacher) => {
        const teacherUpdatedAt = new Date(teacher.updated_at);
        return teacherUpdatedAt > latest ? teacherUpdatedAt : latest;
      }, new Date(0));
      await db.sync_meta.update('teachers_local', { last_sync_at: latestTeacherUpdate.toISOString() });

      // Pull Students
      const { data: cloudStudents, error: studentsError } = await supabase
        .from('students_cloud')
        .select('*')
        .eq('school_id', schoolId)
        .gt('updated_at', lastSyncTimes.get('students_local') || new Date(0).toISOString());
      if (studentsError) throw studentsError;
      if (cloudStudents && cloudStudents.length > 0) {
        // Map local students by student_code for efficient lookup
        const localStudentsMap = new Map((await db.students_local.where('school_id').equals(schoolId).toArray()).map(s => [s.student_code, s]));

        const mergedStudents = cloudStudents.map(cloudStudent => {
          const localStudent = localStudentsMap.get(cloudStudent.student_code); // Match by student_code
          if (localStudent) {
            // Merge, preserving local PII
            return {
              ...localStudent, // Start with local data
              ...cloudStudent, // Overlay cloud data (non-PII fields)
              // Explicitly keep local PII if cloud doesn't provide it (which it shouldn't)
              first_name: localStudent.first_name || cloudStudent.first_name,
              last_name: localStudent.last_name || cloudStudent.last_name,
              needs_sync: 0,
            };
          } else {
            // New student from cloud, PII will be populated from local import staging or other means
            return { ...cloudStudent, needs_sync: 0 };
          }
        });
        await db.students_local.bulkPut(mergedStudents);
      }
      await db.sync_meta.update('students_local', { last_sync_at: new Date().toISOString() });

      // Pull Schools and Usage Counters
      await this.pullSchools(schoolId);
      await this.pullUsageCounters(schoolId);

    } catch (error) {
      toast.error('Error pulling tables:', error);
      throw error; // Re-throw to be caught by syncAll
    }
  }

  async pullSchools(schoolId) {
    if (!schoolId) return;
    try {
      const { data: schools, error } = await supabase
        .from('schools')
        .select('*')
        .eq('id', schoolId); // Assuming a school only syncs its own data
      if (error) throw error;
      if (schools.length > 0) await db.schools.bulkPut(schools);
      console.log(`[SyncService] Pulled ${schools.length} school records.`);
    } catch (error) {
      toast.error('Error pulling schools:', error);
      throw error;
    }
  }

  async pullUsageCounters(schoolId) {
    if (!schoolId) return;
    const { setUsageCounters } = useUsageCounterStore.getState();
    try {
      const { data: usageCounters, error } = await supabase
        .from('usage_counters')
        .select('*')
        .eq('school_id', schoolId);
      if (error) throw error;
      if (usageCounters.length > 0) {
        await db.usage_counters.bulkPut(usageCounters);
        setUsageCounters(usageCounters);
      }
      console.log(`[SyncService] Pulled ${usageCounters.length} usage counter records.`);
    } catch (error) {
      toast.error('Error pulling usage counters:', error);
      throw error;
    }
  }

  async syncUsageCounters() {
    const { setUsageCounters } = useUsageCounterStore.getState();
    try {
      const usageCountersToSync = await db.usage_counters
        .where('needs_sync')
        .equals(1)
        .toArray();

      if (usageCountersToSync.length === 0) return;

      for (const counter of usageCountersToSync) {
        const { school_id, month_year, csv_exports, classes_created, teachers_created, attendance_records_marked } = counter;
        
        // Call the PostgreSQL function to atomically increment counters
        const { error } = await supabase.rpc('increment_usage_counter', {
          p_school_id: school_id,
          p_month_year: month_year,
          p_csv_exports_inc: csv_exports,
          p_classes_inc: classes_created,
          p_teachers_inc: teachers_created,
          p_attendance_inc: attendance_records_marked,
        });

        if (error) throw error;

        // Mark as synced in local DB and reset increments
        await db.usage_counters.update(counter.id, {
          needs_sync: 0,
          csv_exports: 0,
          classes_created: 0,
          teachers_created: 0,
          attendance_records_marked: 0,
          updated_at: new Date().toISOString(),
        });
      }
      toast.success(`Synced ${usageCountersToSync.length} usage counter updates.`);
      // Refresh the store after sync
      const updatedCounters = await db.usage_counters.toArray();
      setUsageCounters(updatedCounters);
    } catch (error) {
      toast.error('Error syncing usage counters:', error);
      throw error;
    }
  }

  async syncAttendance() {
    try {
      const attendanceToSync = await db.attendance
        .where('needs_sync')
        .equals(1)
        .toArray();

      if (attendanceToSync.length === 0) return;

      // Prepare records for Supabase. Remove local-only fields.
      const recordsForSupabase = attendanceToSync.map(record => {
        const { needs_sync, ...rest } = record; // Only remove needs_sync
        return { ...rest, updated_at: new Date().toISOString() };
      });

      const { error } = await supabase.from('attendance').upsert(recordsForSupabase, { onConflict: 'student_code,date,school_id' });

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

  async processQueue() {
    const queuedItems = await db.sync_queue
      .where('retry_count')
      .below(MAX_RETRIES)
      .toArray();

    for (const item of queuedItems) {
      try {
        const { table_name, record_id, action } = item;
        const record = await db[table_name].get(record_id);

        if (!record) {
          await db.sync_queue.delete(item.id);
          continue;
        }

        switch (action) {
          case 'insert':
          case 'update':
            await supabase.from(table_name).upsert(record);
            break;
          case 'delete':
            await supabase.from(table_name).delete().match({ id: record_id });
            break;
        }

        await db.sync_queue.delete(item.id);
      } catch (error) {
        await db.sync_queue.update(item.id, {
          retry_count: item.retry_count + 1,
          last_attempt: new Date().toISOString(),
          error: error.message
        });
      }
    }
  }

  async syncStudents(retryCount = 0) {
    try {
      // Get students that need syncing
      const students = await db.students_local
        .where('needs_sync')
        .equals(1)
        .toArray();

      // Get latest server timestamps for each student
      const { data: serverData } = await supabase
        .from('students_cloud')
        .select('student_code, updated_at')
        .in('student_code', students.map(s => s.student_code));

      const serverMap = new Map(serverData?.map(s => [s.student_code, new Date(s.updated_at)]));

      // Split into updates and inserts
      for (const student of students) {
        const serverTimestamp = serverMap.get(student.student_code);

        if (!serverTimestamp || new Date(student.local_updated_at) > serverTimestamp) {
          try {
            // Remove local-only fields before sync
            const { needs_sync: _, first_name, last_name, ...syncData } = student;

            await supabase
              .from('students_cloud')
              .upsert(syncData);

            // Mark as synced
            await db.students_local
              .where('student_code')
              .equals(student.student_code)
              .modify({ needs_sync: 0 });
          } catch (error) {
            if (retryCount < MAX_RETRIES) {
              await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000));
              return this.syncStudents(retryCount + 1);
            }
            throw error;
          }
        }
      }
    } catch (error) {
      toast.error('Error syncing students:', error);
      throw error;
    }
  }

  async syncTeachers(retryCount = 0) {
    try {
      const teachers = await db.teachers_local
        .where('needs_sync')
        .equals(1)
        .toArray();

      // Get latest server timestamps for each teacher
      const { data: serverData } = await supabase
        .from('teachers_cloud')
        .select('teacher_code, updated_at')
        .in('teacher_code', teachers.map(t => t.teacher_code));

      const serverMap = new Map(serverData?.map(t => [t.teacher_code, new Date(t.updated_at)]));

      // Split into updates and inserts
      for (const teacher of teachers) {
        const serverTimestamp = serverMap.get(teacher.teacher_code);

        if (!serverTimestamp || new Date(teacher.local_updated_at) > serverTimestamp) {
          try {
            // Remove local-only fields and PII before sync
            const { needs_sync: _, first_name, last_name, email, ...syncData } = teacher;

            console.log('[SyncService] Pushing to teachers_cloud (syncData):', syncData);
            await supabase
              .from('teachers_cloud')
              .upsert(syncData);

            // Mark as synced
            await db.teachers_local
              .where('teacher_code')
              .equals(teacher.teacher_code)
              .modify({ needs_sync: 0 });
          } catch (error) {
            if (retryCount < MAX_RETRIES) {
              await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 1000));
              return this.syncTeachers(retryCount + 1);
            }
            throw error;
          }
        }
      }
    } catch (error) {
      toast.error('Error syncing teachers:', error);
      throw error;
    }
  }

  async cleanupExpiredRecords() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const tables = ['students_local', 'teachers_local', 'attendance', 'classes'];
    
    await Promise.all(tables.map(async (table) => {
      await db[table]
        .where('is_deleted')
        .equals(1)
        .and(record => new Date(record.updated_at) < thirtyDaysAgo)
        .delete();
    }));
  }

  async syncAttendanceQueue() {
    const pendingRecords = await db.attendance_queue_local
      .where('is_synced')
      .equals(0)
      .and(record => record.sync_attempt_count < 3)
      .toArray();

    for (const record of pendingRecords) {
      try {
        const { error } = await supabase
          .from('attendance_queue')
          .insert([{
            school_id: record.school_id,
            teacher_code: record.teacher_code,
            date: record.date,
            payload: JSON.parse(record.payload),
            local_updated_at: new Date().toISOString()
          }]);

        if (error) throw error;

        await db.attendance_queue_local.update(record.id, {
          is_synced: 1,
          sync_attempt_count: record.sync_attempt_count + 1
        });
      } catch (error) {
        toast.error('Failed to sync attendance queue record:', error);
        await db.attendance_queue_local.update(record.id, {
          sync_attempt_count: record.sync_attempt_count + 1
        });
      }
    }
  }

  /**
   * Sync staged imports to cloud
   */
  async syncStagedImports() {
    const stagedImports = await db.import_staging_local
      .where('status')
      .equals('pending_sync')
      .toArray();

    for (const imp of stagedImports) {
      try {
        // Derive importerRole from local teachers_local table
        const importerTeacher = await db.teachers_local.where('teacher_code').equals(imp.created_by).first();
        const importerRole = importerTeacher?.role || 'teacher'; // Default to 'teacher' if not found

        let functionToInvoke = 'process-smart-import';
        let edgeFunctionBody = {
          importId: imp.id,
          schoolId: imp.school_id,
          dataType: imp.data_type,
          rawDataJson: imp.raw_data_json,
          importerRole: importerRole,
        };

        if (imp.data_type.startsWith('local_')) {
          functionToInvoke = 'process-local-imports';
          edgeFunctionBody = {
            localImportStagingId: imp.id, // Pass local ID for status update
            school_id: imp.school_id,
            data_type: imp.data_type,
            raw_data_json: imp.raw_data_json,
            created_by: imp.created_by,
          }; 
        } else if (importerRole === 'headteacher' && imp.data_type === 'student') {
          functionToInvoke = 'process-headteacher-student-import';
        } else if (importerRole === 'headteacher' && imp.data_type === 'class') {
          functionToInvoke = 'process-headteacher-class-import';
        }

        console.log(`[SyncService] Invoking Edge Function: ${functionToInvoke} with body:`, edgeFunctionBody);
        const { data, error } = await supabase.functions.invoke(functionToInvoke, {
          body: edgeFunctionBody,
        });
        console.log(`[SyncService] Edge Function ${functionToInvoke} response - data:`, data, 'error:', error);

        if (error) throw error;

        if (data?.status === 'complete') {
          await db.import_staging_local.update(imp.id, { status: 'complete', needs_sync: 0 });
        } else if (data?.status === 'error') {
          await db.import_staging_local.update(imp.id, { 
            status: 'error', 
            error_details: JSON.stringify(data.errorsEncountered || data.error || 'Unknown error'),
            needs_sync: 0
          });
          throw new Error(data.message || 'Import processed with errors.');
        } else {
          throw new Error(data?.error || 'Unknown error processing import');
        }
      } catch (error) {
        toast.error('Failed to sync import:', error);
        await db.import_staging_local.update(imp.id, { 
          status: 'error', 
          error_details: error.message 
        });
      }
    }
  }

  /**
   * Sync approved students from cloud
   */
  async syncApprovedStudents() {
    try {
      const { data: cloudStudents, error } = await supabase
        .from('students_cloud')
        .select('*')
        .eq('status', 'enrolled');

      if (error) throw error;

      if (cloudStudents) {
        for (const cloudStudent of cloudStudents) {
          // Get PII from local import records
          const importRecord = await db.import_staging_local
            .where('school_id').equals(cloudStudent.school_id)
            .and(imp => {
              const parsedData = JSON.parse(imp.raw_data_json);
              return parsedData.some(s => s.student_code === cloudStudent.student_code);
            })
            .first();

          let localPII = {
            first_name: '',
            last_name: ''
          };

          if (importRecord) {
            const parsedData = JSON.parse(importRecord.raw_data_json);
            const matchingStudent = parsedData.find(s => 
              s.student_code === cloudStudent.student_code
            );
            if (matchingStudent) {
              localPII = {
                first_name: matchingStudent.first_name || '',
                last_name: matchingStudent.last_name || ''
              };
            }
          }

          // Merge cloud data with local PII
          const localStudent = {
            ...cloudStudent,
            ...localPII
          };

          // Update or insert in local DB
          await db.students_local.put(localStudent);
        }
      }
    } catch (error) {
      toast.error('Failed to sync approved students:', error);
      throw error;
    }
  }

  /**
   * Sync document metadata from cloud
   */
  async syncDocuments() {
    try {
      const { data: cloudDocs, error } = await supabase
        .from('documents')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      for (const doc of cloudDocs) {
        const localDoc = await db.documents_local.get(doc.id);
        
        if (!localDoc || localDoc.updated_at < doc.updated_at) {
          await db.documents_local.put(doc);
        }
      }
    } catch (error) {
      toast.error('Failed to sync documents:', error);
      throw error;
    }
  }

  /**
   * Sync classes from cloud
   */
  async syncClasses() {
    try {
      const { data: cloudClasses, error } = await supabase
        .from('classes')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      for (const cls of cloudClasses) {
        const localClass = await db.classes.get(cls.id);
        
        if (!localClass || localClass.updated_at < cls.updated_at) {
          await db.classes.put(cls);
        }
      }
    } catch (error) {
      toast.error('Failed to sync classes:', error);
      throw error;
    }
  }

  /**
   * Start periodic sync
   */
  startPeriodicSync(intervalMinutes = 5) {
    this.syncInterval = setInterval(() => {
      if (this.isOnline && !this.isSyncing) {
        this.sync();
      }
    }, intervalMinutes * 60 * 1000);
  }

  /**
   * Stop periodic sync
   */
  stopPeriodicSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  /**
   * Clean up event listeners
   */
  cleanup() {
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    this.stopPeriodicSync();
  }
}

// Export singleton instance
export const syncService = new SyncService();

export const syncStudents = (schoolId) => {
  const { setStudents, setLastSync } = useStudentStore.getState();

  const fetchAndSetStudents = async () => {
    if (!schoolId) return;

    try {
      const { data, error } = await supabase
        .from('students_cloud')
        .select('id, student_code, class_id, status, enrolled_at, created_at, updated_at')
        .eq('school_id', schoolId);

      if (error) throw error;

      setStudents(data);
      setLastSync(new Date());
    } catch (err) {
      console.error('Error fetching cloud students:', err);
    }
  };

  // Initial fetch
  fetchAndSetStudents();

  // Poll for updates every 5 seconds
  const intervalId = setInterval(fetchAndSetStudents, 5000);

  // Return a function to clear the interval
  return () => clearInterval(intervalId);
};

export const syncTeachers = (schoolId) => {
  const { setTeachers, setLastSync } = useTeacherStore.getState();

  const fetchAndSetTeachers = async () => {
    if (!schoolId) return;

    try {
      const { data, error } = await supabase
        .from('teachers_cloud')
        .select('id, teacher_code, role, approved, department, created_at, updated_at')
        .eq('school_id', schoolId);

      if (error) throw error;

      setTeachers(data);
      setLastSync(new Date());
    } catch (err) {
      console.error('Error fetching cloud teachers:', err);
    }
  };

  // Initial fetch
  fetchAndSetTeachers();

  // Poll for updates every 5 seconds
  const intervalId = setInterval(fetchAndSetTeachers, 5000);

  // Return a function to clear the interval
  return () => clearInterval(intervalId);
};

export const syncApprovals = () => {
  const { students } = useStudentStore.getState();
  const { teachers } = useTeacherStore.getState();
  const { setPendingStudents, setPendingTeachers } = useApprovalStore.getState();

  const pendingStudents = students.filter(student => student.status === 'pending_approval');
  const pendingTeachers = teachers.filter(teacher => teacher.approved === false);

  setPendingStudents(pendingStudents);
  setPendingTeachers(pendingTeachers);
};

export const syncClasses = (schoolId) => {
  const { setClasses, setLastSync } = useClassStore.getState();

  const fetchAndSetClasses = async () => {
    if (!schoolId) return;

    try {
      const { data, error } = await supabase
        .from('classes')
        .select('*')
        .eq('school_id', schoolId);

      if (error) throw error;

      setClasses(data);
      setLastSync(new Date());
    } catch (err) {
      console.error('Error fetching cloud classes:', err);
    }
  };

  // Initial fetch
  fetchAndSetClasses();

  // Poll for updates every 5 seconds
  const intervalId = setInterval(fetchAndSetClasses, 5000);

  // Return a function to clear the interval
  return () => clearInterval(intervalId);
};

export const syncAttendance = (teacherId) => {
  const { setAttendanceRecords, setLastSync } = useAttendanceStore.getState();

  const fetchAndSetAttendance = async () => {
    if (!teacherId) return;

    try {
      // First, get all unique class_ids associated with this teacher from the attendance table
      const { data: teacherAttendance, error: attendanceError } = await supabase
        .from('attendance')
        .select('class_id')
        .eq('teacher_id', teacherId)
        .limit(1000); // Limit to avoid fetching too much data

      if (attendanceError) throw attendanceError;

      const classIds = [...new Set(teacherAttendance.map(record => record.class_id))];

      if (classIds.length === 0) {
        setAttendanceRecords([]);
        setLastSync(new Date());
        return;
      }

      // Then, fetch all attendance records for those class_ids
      const { data, error } = await supabase
        .from('attendance')
        .select('id, student_id, class_id, date, status, notes, local_updated_at, server_updated_at, conflict_version')
        .in('class_id', classIds);

      if (error) throw error;

      setAttendanceRecords(data);
      setLastSync(new Date());
    } catch (err) {
      console.error('Error fetching cloud attendance:', err);
    }
  };

  // Initial fetch
  fetchAndSetAttendance();

  // Poll for updates every 5 seconds
  const intervalId = setInterval(fetchAndSetAttendance, 5000);

  // Return a function to clear the interval
  return () => clearInterval(intervalId);
};
