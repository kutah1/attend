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
import { attendanceSyncService } from './attendanceSyncService';
import { schoolSyncService } from './schoolSyncService';
import { classSyncService } from './classSyncService';
import { teacherSyncService } from './teacherSyncService';
import { studentSyncService } from './studentSyncService';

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
    this.schoolId = null; // Initialize schoolId

    // Setup online/offline listeners
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
  }

  setTeacherCode(teacherCode) {
    this.teacherCode = teacherCode;
  }

  
  setSchoolId(schoolId) {
    this.schoolId = schoolId;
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
        studentSyncService.syncStudents(),
        teacherSyncService.syncTeachers(),
        attendanceSyncService.syncAttendance(),
        schoolSyncService.syncSchools(),
        classSyncService.syncClasses(),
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
      await classSyncService.pullClasses(schoolId);

      // Pull Teachers
      await teacherSyncService.pullTeachers(schoolId);

      // Pull Students
      await studentSyncService.syncStudentsFromCloud(schoolId);

      // Pull Schools and Usage Counters
      await schoolSyncService.pullSchools(schoolId);
      await this.pullUsageCounters(schoolId);
      await attendanceSyncService.pullAttendance(schoolId);

    } catch (error) {
      toast.error('Error pulling tables:', error);
      throw error; // Re-throw to be caught by syncAll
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



export const syncApprovals = () => {
  const { students } = useStudentStore.getState();
  const { teachers } = useTeacherStore.getState();
  const { setPendingStudents, setPendingTeachers } = useApprovalStore.getState();

  const pendingStudents = students.filter(student => student.status === 'pending_approval');
  const pendingTeachers = teachers.filter(teacher => teacher.approved === false);

  setPendingStudents(pendingStudents);
  setPendingTeachers(pendingTeachers);
};


