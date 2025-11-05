import { db } from '../db';
import { supabase } from '../utils/supabaseClient';
import { toast } from 'sonner';

class StudentSyncService {
  async syncStudents() {
    await this.syncStudentsToCloud();
    await this.syncStudentsFromCloud();
  }

  async syncStudentsToCloud() {
    try {
      const recordsToSync = await db.students_local.where('needs_sync').equals(1).toArray();
      if (recordsToSync.length === 0) {
        return;
      }

      const cloudSafeRecords = recordsToSync.map(record => {
        const { first_name, last_name, needs_sync, created_at, updated_at, ...cloudData } = record;
        return cloudData;
      });

      console.log('Attempting to upsert student records to cloud:', cloudSafeRecords);
      const { error } = await supabase
        .from('students_cloud')
        .upsert(cloudSafeRecords, { onConflict: 'student_code', ignoreDuplicates: false });
      console.log('Supabase upsert error (students):', error);

      if (error) {
        throw new Error(error.message);
      }

      const syncedRecordIds = recordsToSync.map(r => r.id);
      await db.students_local.where('id').anyOf(syncedRecordIds).modify({ needs_sync: 0 });

      toast.success(`Successfully synced ${recordsToSync.length} student records to cloud.`);
    } catch (error) {
        toast.error('Error syncing students to cloud: ' + error.message);
    }
  }

  async syncStudentsFromCloud(schoolId) {
    if (!schoolId) return;

    const lastSync = await db.sync_meta.get({ table_name: 'students_local' });
    const lastSyncTimestamp = lastSync ? lastSync.last_sync_at : null;

    try {
        let query = supabase
            .from('students_cloud')
            .select('*')
            .eq('school_id', schoolId);

        if (lastSyncTimestamp) {
            query = query.gt('updated_at', lastSyncTimestamp);
        }

        const { data: cloudRecords, error } = await query;

        if (error) {
            throw new Error(error.message);
        }

        if (cloudRecords.length === 0) {
            return;
        }

        for (const cloudRecord of cloudRecords) {
            const existingLocal = await db.students_local.where('student_code').equals(cloudRecord.student_code).first();

            if (existingLocal) {
                if (new Date(cloudRecord.updated_at) > new Date(existingLocal.updated_at)) {
                    // Preserve local PII (first_name, last_name) when updating from cloud
                    await db.students_local.update(existingLocal.id, {
                        ...cloudRecord,
                        first_name: existingLocal.first_name,
                        last_name: existingLocal.last_name,
                        needs_sync: 0, // Mark as synced
                    });
                }
            } else {
                await db.students_local.add({
                    ...cloudRecord,
                    first_name: 'Unknown',
                    last_name: 'Student',
                    needs_sync: 0,
                });
            }
        }

        await db.sync_meta.put({ table_name: 'students_local', last_sync_at: new Date().toISOString() });

        toast.success(`Successfully synced ${cloudRecords.length} student records from cloud.`);
    } catch (error) {
        toast.error('Error syncing students from cloud: ' + error.message);
    }
  }
}

export const studentSyncService = new StudentSyncService();