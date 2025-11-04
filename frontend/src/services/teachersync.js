import { db } from '../db';
import { supabase } from '../utils/supabaseClient';
import { toast } from 'sonner';

export async function syncTeachersToCloud() {
  try {
    const teachersToSync = await db.teachers_local
      .where('needs_sync')
      .equals(1)
      .toArray();

    if (teachersToSync.length === 0) {
      console.log('[TeacherSync] No local teachers to sync.');
      return;
    }

    console.log(`[TeacherSync] Attempting to sync ${teachersToSync.length} local teachers to cloud.`);

    for (const teacher of teachersToSync) {
      try {
        // Remove local-only fields and PII before sync
        const { needs_sync: _, first_name, last_name, email, ...syncData } = teacher;

        // Ensure user_id is null if not present, as it's a foreign key in teachers_cloud
        const dataToUpsert = { ...syncData, user_id: syncData.user_id || null };

        console.log('[TeacherSync] Pushing to teachers_cloud (dataToUpsert):', dataToUpsert);
        const { error } = await supabase
          .from('teachers_cloud')
          .upsert(dataToUpsert, { onConflict: 'teacher_code' });

        if (error) {
          console.error('[TeacherSync] Supabase upsert error for teacher', teacher.id, ':', error);
          throw new Error(error.message);
        }

        // Mark as synced in local DB
        await db.teachers_local
          .where('id')
          .equals(teacher.id)
          .modify({ needs_sync: 0 });

        console.log('[TeacherSync] Successfully synced teacher', teacher.id);

      } catch (innerError) {
        console.error('[TeacherSync] Error processing single teacher sync:', innerError);
        toast.error(`Failed to sync teacher ${teacher.teacher_code}: ${innerError.message}`);
        // Optionally, update needs_sync to a specific error state or increment retry count
      }
    }
    toast.success(`Successfully synced ${teachersToSync.length} teacher records to cloud.`);
  } catch (error) {
    console.error('[TeacherSync] Overall error during teacher sync:', error);
    toast.error('Error during teacher synchronization: ' + error.message);
  }
}
