import { db } from '../db';
import { supabase } from '../utils/supabaseClient';
import { toast } from 'sonner';

class ClassSyncService {
  async syncClasses() {
    try {
      const classesToSync = await db.classes
        .where('needs_sync')
        .equals(1)
        .toArray();

      if (classesToSync.length === 0) return;

      const recordsForSupabase = classesToSync.map(record => {
        const { needs_sync, local_updated_at, server_updated_at, created_at, updated_at, ...rest } = record;
        return rest;
      });

      const { error } = await supabase.from('classes').upsert(recordsForSupabase, { onConflict: 'school_id,name' });

      if (error) throw error;

      await db.classes.bulkUpdate(classesToSync.map(record => ({
        key: record.id,
        changes: { needs_sync: 0, server_updated_at: new Date().toISOString() }
      })));

      console.log(`Synced ${classesToSync.length} class records.`);
    } catch (error) {
      toast.error('Error syncing classes:', error);
      throw error;
    }
  }

  async pullClasses(schoolId) {
    if (!schoolId) return;

    const lastSyncTime = (await db.sync_meta.get({ table_name: 'classes' }))?.last_sync_at || new Date(0).toISOString();

    try {
      const { data: cloudClasses, error } = await supabase
        .from('classes')
        .select('*')
        .eq('school_id', schoolId)
        .gt('updated_at', lastSyncTime);

      if (error) throw error;

      if (cloudClasses && cloudClasses.length > 0) {
        await db.classes.bulkPut(cloudClasses);
      }

      await db.sync_meta.update('classes', { last_sync_at: new Date().toISOString() });

    } catch (error) {
      toast.error('Error pulling classes:', error);
      throw error;
    }
  }
}

export const classSyncService = new ClassSyncService();
