import { db } from '../db';
import axios from 'axios';
import { BehaviorSubject } from 'rxjs';
import { toast } from 'sonner';
import { v4 as uuidv4 } from 'uuid';
import useStagingStore from '../stores/stagingStore';

// ✅ Configure Axios for backend communication
const backendApi = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000',
  withCredentials: true, // Important for sending cookies (e.g., session tokens)
});

// Local sync status observable
export const localSyncStatus = new BehaviorSubject({
  status: 'idle',
  progress: 0,
  error: null,
});

class LocalSyncService {
  constructor() {
    this.isSyncing = false;
  }

  async syncAllLocal(schoolId) {
    if (this.isSyncing) return;
    this.isSyncing = true;

    try {
      localSyncStatus.next({ status: 'syncing', progress: 0, error: null });

      // 1️⃣ Pull latest changes from backend
      await this.pullChangesFromBackend(schoolId);
      localSyncStatus.next({ status: 'syncing', progress: 50, error: null });

      // 2️⃣ Push local changes to backend
      await this.pushChangesToBackend();
      localSyncStatus.next({ status: 'syncing', progress: 100, error: null });

      localSyncStatus.next({ status: 'completed', progress: 100, error: null });
      toast.success('Local sync completed successfully');
    } catch (error) {
      console.error('Sync error:', error);
      localSyncStatus.next({ status: 'error', progress: 0, error: error.message });
      toast.error('Error during local sync: ' + error.message);
    } finally {
      this.isSyncing = false;
    }
  }

  async pullChangesFromBackend(schoolId) {
    try {
      const lastSyncAt = (await db.sync_meta.get({ id: 1 }))?.last_sync_at;

      const response = await backendApi.get('/sync/pull', {
        params: {
          lastSyncAt,
          schoolId,
        },
      });

      const { data, newSyncAt } = response.data;

      for (const table in data) {
        if (db[table]) {
          const recordsToSave = data[table].map(record => this.formatRecordForFrontend(record, table));
          await db[table].bulkPut(recordsToSave);
        }
      }

      await db.sync_meta.update(1, { last_sync_at: newSyncAt });
      toast.success('Pulled changes from local backend.');
    } catch (error) {
      console.error('Error pulling from backend:', error);
      toast.error('Error pulling changes from local backend: ' + error.message);
      throw error;
    }
  }

  formatRecordForFrontend(record, tableName) {
    const formattedRecord = { ...record };

    formattedRecord.needs_sync = 0;

    const booleans = ['is_deleted', 'approved', 'is_downloaded', 'is_synced'];
    for (const key of booleans) {
        if (key in formattedRecord) {
            formattedRecord[key] = formattedRecord[key] ? 1 : 0;
        }
    }

    switch (tableName) {
      case 'teachers_local':
        if (!formattedRecord.first_name) formattedRecord.first_name = '';
        if (!formattedRecord.last_name) formattedRecord.last_name = '';
        if (!formattedRecord.email) formattedRecord.email = '';
        break;
      case 'students_local':
        if (!formattedRecord.first_name) formattedRecord.first_name = '';
        if (!formattedRecord.last_name) formattedRecord.last_name = '';
        if (typeof formattedRecord.status !== 'string') {
          formattedRecord.status = String(formattedRecord.status || 'enrolled');
        }
        break;
    }

    return formattedRecord;
  }

  async pushChangesToBackend() {
    const recordsToSync = useStagingStore.getState().recordsToSync;
    if (recordsToSync.length === 0) return;

    const changesToPush = recordsToSync.map(record => ({
      type: record.id ? 'update' : 'create',
      table: record.table,
      record: this.formatRecordForBackend(record, record.table),
    }));

    try {
      const response = await backendApi.post('/sync/push', { changes: changesToPush });
      const results = response.data;

      for (const result of results) {
        if (db[result.table]) {
            if (result.status === 'success' || result.status === 'conflict_resolved') {
              await db[result.table].update(result.id, {
                needs_sync: 0,
                conflict_version: result.conflict_version,
                server_updated_at: new Date().toISOString(),
              });
            } else if (result.status === 'conflict') {
              await db[result.table].put(result.resolvedRecord);
            } else {
              toast.error(
                `Failed to sync record ${result.id} in table ${result.table}: ${result.message}`
              );
            }
        } else {
            toast.error(`Received sync result for unknown table: ${result.table}`);
        }
      }

      // Clear the staging store after a successful sync
      useStagingStore.getState().clearRecordsToSync();

      toast.success('Pushed changes to local backend.');
    } catch (error) {
      console.error('Error pushing to backend:', error);
      toast.error('Error pushing changes to local backend: ' + error.message);
      throw error;
    }
  }

  formatRecordForBackend(record, tableName) {
    let whitelistedRecord = {};

    // Whitelist fields for each table based on backend schema
    switch (tableName) {
      case 'schools':
        whitelistedRecord = {
          id: record.id,
          slug: record.slug,
          name: record.name,
          plan_code: record.plan_code,
          is_deleted: !!record.is_deleted,
          created_at: record.created_at,
          updated_at: record.updated_at,
          secret_key: record.secret_key,
        };
        break;
      case 'classes':
        whitelistedRecord = {
          id: record.id,
          school_id: record.school_id,
          name: record.name,
          is_deleted: !!record.is_deleted,
          created_at: record.created_at,
          updated_at: record.updated_at,
        };
        break;
      case 'teachers_local':
        whitelistedRecord = {
          id: record.id,
          teacher_code: record.teacher_code,
          school_id: record.school_id,
          role: record.role,
          approved: !!record.approved,
          is_deleted: !!record.is_deleted,
          created_at: record.created_at,
          updated_at: record.updated_at,
        };
        break;
      case 'students_local':
        whitelistedRecord = {
          id: record.id,
          student_code: record.student_code,
          school_id: record.school_id,
          class_id: record.class_id,
          status: record.status,
          is_deleted: !!record.is_deleted,
          enrolled_at: record.enrolled_at,
          created_at: record.created_at,
          updated_at: record.updated_at,
        };
        break;
      case 'attendance':
        whitelistedRecord = {
          id: record.id,
          school_id: record.school_id,
          class_id: record.class_id,
          student_code: record.student_code,
          teacher_code: record.teacher_code,
          date: record.date,
          status: record.status,
          notes: record.notes,
          approved_by: record.approved_by,
          conflict_version: record.conflict_version,
          is_deleted: !!record.is_deleted,
          local_updated_at: record.local_updated_at, 
        };
        break;
      case 'import_staging_local':
        whitelistedRecord = {
          id: record.id,
          school_id: record.school_id,
          upload_timestamp: record.upload_timestamp,
          data_type: record.data_type,
          raw_data_json: record.raw_data_json,
          status: record.status,
          error_details: record.error_details,
          created_by: record.created_by,
          is_deleted: !!record.is_deleted,
          created_at: record.created_at,
          updated_at: record.updated_at,
        };
        break;
      default:
        // For other tables, return the record with basic cleanup
        const formattedRecord = { ...record };
        delete formattedRecord.needs_sync;
        delete formattedRecord.local_updated_at;
        delete formattedRecord.server_updated_at;
        return formattedRecord;
    }

    return whitelistedRecord;
  }

  async processImportStaging() {
    try {
      const recordsToProcess = await db.import_staging_local
        .where('status')
        .equals('pending_sync')
        .toArray();

      for (const record of recordsToProcess) {
        try {
          const rawData = JSON.parse(record.raw_data_json);
          const schoolId = record.school_id;

          switch (record.data_type) {
            case 'student':
              for (const studentData of rawData) {
                const studentId = uuidv4();
                await db.students_local.put({
                  id: studentId,
                  school_id: schoolId,
                  student_code: studentData.student_code || uuidv4(), // Generate if not provided
                  class_id: studentData.class_id || null,
                  first_name: studentData.first_name,
                  last_name: studentData.last_name,
                  status: 'pending_approval', // Default status for imported students
                  is_deleted: 0,
                  enrolled_at: studentData.enrolled_at || new Date().toISOString(),
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                });
              }
              break;
            case 'teacher':
              for (const teacherData of rawData) {
                const teacherId = uuidv4();
                await db.teachers_local.put({
                  id: teacherId,
                  school_id: schoolId,
                  teacher_code: teacherData.teacher_code || uuidv4(),
                  first_name: teacherData.first_name,
                  last_name: teacherData.last_name,
                  email: teacherData.email,
                  role: teacherData.role || 'teacher',
                  approved: 0, // Teachers need approval
                  is_deleted: 0,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                });
              }
              break;
            case 'class':
              for (const classData of rawData) {
                const classId = uuidv4();
                await db.classes.put({
                  id: classId,
                  school_id: schoolId,
                  name: classData.name,
                  is_deleted: 0,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                });
              }
              break;
            case 'school':
              // This case might be less common for teacher imports, but included for completeness
              for (const schoolData of rawData) {
                const schoolId = uuidv4();
                await db.schools.put({
                  id: schoolId,
                  slug: schoolData.slug,
                  name: schoolData.name,
                  plan_code: schoolData.plan_code || 'FREE',
                  is_deleted: 0,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                  secret_key: schoolData.secret_key || 'TEMP_KEY',
                });
              }
              break;
            default:
              throw new Error(`Unknown data_type: ${record.data_type}`);
          }

          // Mark as complete if successful
          await db.import_staging_local.update(record.id, {
            status: 'complete',
            error_details: null,
            needs_sync: 1, // Mark for sync to cloud
            updated_at: new Date().toISOString(),
          });
        } catch (innerError) {
          console.error(`Error processing import_staging_local record ${record.id}:`, innerError);
          await db.import_staging_local.update(record.id, {
            status: 'error',
            error_details: innerError.message,
            needs_sync: 1, // Mark for sync to cloud
            updated_at: new Date().toISOString(),
          });
        }
      }
      toast.success('Processed local import staging records.');
    } catch (error) {
      console.error('Error in processImportStaging:', error);
      toast.error('Error processing local import staging: ' + error.message);
      throw error;
    }
  }

  // ✅ Authentication: Attach Bearer token to requests
  setAuthToken(token) {
    if (token) {
      backendApi.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete backendApi.defaults.headers.common['Authorization'];
    }
  }
}

export const localSyncService = new LocalSyncService();