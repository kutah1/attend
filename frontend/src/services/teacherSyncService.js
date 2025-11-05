import { db } from '../db';
import { supabase } from '../utils/supabaseClient';
import { toast } from 'sonner';

class TeacherSyncService {
  async syncTeachers() {
    try {
      const teachersToSync = await db.teachers_local
        .where('needs_sync')
        .equals(1)
        .toArray();

      if (teachersToSync.length === 0) {
        return;
      }

      for (const teacher of teachersToSync) {
        try {
          const { needs_sync: _, first_name, last_name, email, created_at, updated_at, local_updated_at, server_updated_at, ...syncData } = teacher;

          const dataToUpsert = { ...syncData, user_id: syncData.user_id || null };

          console.log('Syncing teacher data:', dataToUpsert);

          const { error } = await supabase
            .from('teachers_cloud')
            .upsert(dataToUpsert, { onConflict: 'teacher_code' });

          if (error) {
            throw new Error(error.message);
          }

          await db.teachers_local
            .where('id')
            .equals(teacher.id)
            .modify({ needs_sync: 0 });

        } catch (innerError) {
          toast.error(`Failed to sync teacher ${teacher.teacher_code}: ${innerError.message}`);
        }
      }
      toast.success(`Successfully synced ${teachersToSync.length} teacher records to cloud.`);
    } catch (error) {
      toast.error('Error during teacher synchronization: ' + error.message);
    }
  }

  async pullTeachers(schoolId) {
    if (!schoolId) return;

    const lastSync = await db.sync_meta.get({ table_name: 'teachers_local' });
    const lastSyncTimestamp = lastSync ? lastSync.last_sync_at : null;

    try {
      let query = supabase
        .from('teachers_cloud')
        .select('*')
        .eq('school_id', schoolId);

      if (lastSyncTimestamp) {
        query = query.gt('updated_at', lastSyncTimestamp);
      }

      const { data: cloudTeachers, error } = await query;

      if (error) throw error;

      if (cloudTeachers && cloudTeachers.length > 0) {
        const localTeachersMap = new Map((await db.teachers_local.where('school_id').equals(schoolId).toArray()).map(t => [t.teacher_code, t]));

        const mergedTeachers = cloudTeachers.map(cloudTeacher => {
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
        await db.teachers_local.bulkPut(mergedTeachers);
      }

      const latestTeacherUpdate = cloudTeachers.reduce((latest, teacher) => {
        const teacherUpdatedAt = new Date(teacher.updated_at);
        return teacherUpdatedAt > latest ? teacherUpdatedAt : latest;
      }, new Date(0));
      await db.sync_meta.update('teachers_local', { last_sync_at: latestTeacherUpdate.toISOString() });

    } catch (error) {
      toast.error('Error pulling teachers:', error);
      throw error;
    }
  }
}

export const teacherSyncService = new TeacherSyncService();
