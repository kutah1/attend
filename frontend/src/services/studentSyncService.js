import { db } from '../db';
import { supabase } from '../utils/supabaseClient';
import useAuthStore from '../stores/authStore';

/**
 * Uploads locally created or updated student records to the cloud.
 */
export const syncStudentsToCloud = async () => {
  const schoolId = useAuthStore.getState().schoolId;
  if (!schoolId) return { success: false, error: new Error('School ID not available.') };

  const recordsToSync = await db.students_local.where('needs_sync').equals(1).toArray();
  if (recordsToSync.length === 0) {
    return { success: true, message: 'No students to sync to cloud.' };
  }

  const cloudSafeRecords = recordsToSync.map(record => {
    const { first_name, last_name, needs_sync, ...cloudData } = record;
    return cloudData;
  });

  const { data, error } = await supabase
    .from('students_cloud')
    .upsert(cloudSafeRecords, { onConflict: 'student_code', ignoreDuplicates: false });

  if (error) {
    console.error('Supabase upsert error:', error);
    return { success: false, error };
  }

  // Clear the needs_sync flag for the successfully synced records
  const syncedRecordIds = recordsToSync.map(r => r.id);
  await db.students_local.where('id').anyOf(syncedRecordIds).modify({ needs_sync: 0 });

  return { success: true, syncedRecords: data };
};

/**
 * Downloads student records from the cloud and updates the local database.
 */
export const syncStudentsFromCloud = async () => {
  const schoolId = useAuthStore.getState().schoolId;
  if (!schoolId) return { success: false, error: new Error('School ID not available.') };

  const lastSync = await db.sync_meta.get({ table_name: 'students_local' });
  const lastSyncTimestamp = lastSync ? lastSync.last_sync_at : new Date(0).toISOString();

  const { data: cloudRecords, error } = await supabase
    .from('students_cloud')
    .select('*')
    .eq('school_id', schoolId)
    .gt('updated_at', lastSyncTimestamp);

  if (error) {
    console.error('Supabase select error:', error);
    return { success: false, error };
  }

  if (cloudRecords.length === 0) {
    return { success: true, message: 'No new student data from cloud.' };
  }

  for (const cloudRecord of cloudRecords) {
    const existingLocal = await db.students_local.where('student_code').equals(cloudRecord.student_code).first();

    if (existingLocal) {
      // Conflict resolution: last write wins. Cloud is newer.
      if (new Date(cloudRecord.updated_at) > new Date(existingLocal.updated_at)) {
        const { id, first_name, last_name, ...localData } = existingLocal;
        await db.students_local.update(id, { ...localData, ...cloudRecord });
      }
    } else {
      // New record from cloud, create a local stub (without PII)
      await db.students_local.add({
        ...cloudRecord,
        first_name: 'Unknown', // PII is not available from cloud
        last_name: 'Student',
        needs_sync: 0, // Already synced
      });
    }
  }

  // Update the last sync timestamp
  await db.sync_meta.put({ table_name: 'students_local', last_sync_at: new Date().toISOString() });

  return { success: true, updatedRecords: cloudRecords.length };
};

/**
 * Main function to orchestrate the two-way sync for students.
 */
export const syncStudents = async () => {
  console.log('Starting student sync...');
  const toCloudResult = await syncStudentsToCloud();
  if (!toCloudResult.success) {
    console.error('Failed to sync students to cloud:', toCloudResult.error);
    // Decide if we should stop or continue
  }

  const fromCloudResult = await syncStudentsFromCloud();
  if (!fromCloudResult.success) {
    console.error('Failed to sync students from cloud:', fromCloudResult.error);
  }
  console.log('Student sync finished.');
};
