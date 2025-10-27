import { db } from '../db';
import { supabase } from '../utils/supabaseClient';
import ErrorHandler from '../utils/errorHandler';
import { toast } from 'sonner';
import { BehaviorSubject } from 'rxjs';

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
    
    // Setup online/offline listeners
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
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
  async syncAll() {
    try {
      syncStatus.next({ status: 'syncing', progress: 0, error: null });

      // Process any queued items first
      await this.processQueue();

      // Perform regular sync
      await Promise.all([
        this.syncStudents(),
        this.syncTeachers(),
        this.syncAttendance(),
        this.syncClasses(),
        this.syncStagedImports()
      ]);

      // Clean up expired records
      await this.cleanupExpiredRecords();
      
      syncStatus.next({ status: 'completed', progress: 100, error: null });
      toast.success('Sync completed successfully');
    } catch (error) {
      syncStatus.next({ status: 'error', progress: 0, error: error.message });
      ErrorHandler.handle(error);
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
            const { needs_sync: _, ...syncData } = student;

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
      console.error('Error syncing students:', error);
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
            // Remove local-only fields before sync
            const { needs_sync: _, ...syncData } = teacher;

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
      console.error('Error syncing teachers:', error);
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
        console.error('Failed to sync attendance queue record:', error);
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

        const functionToInvoke = imp.created_by_role === 'headteacher'
               ? 'process-headteacher-staged-import'
              : 'process-teacher-staged-import';
        const { data, error } = await supabase.functions.invoke(functionToInvoke, {
          body: {
            importId: imp.id,
            schoolId: imp.school_id,
            dataType: imp.data_type,
            rawDataJson: imp.raw_data_json,
          },
        });

        if (error) throw error;

        if (data?.success) {
          await db.import_staging_local.update(imp.id, { status: 'synced' });
        } else {
          throw new Error(data?.error || 'Unknown error processing import');
        }
      } catch (error) {
        console.error('Failed to sync import:', error);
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
      console.error('Failed to sync approved students:', error);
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
      console.error('Failed to sync documents:', error);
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
      console.error('Failed to sync classes:', error);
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
