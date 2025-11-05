import { db } from '../db';
import { supabase } from '../utils/supabaseClient';
import { toast } from 'sonner';

class SchoolSyncService {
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

    async syncSchools() {
        try {
            const schoolsToSync = await db.schools
                .where('needs_sync')
                .equals(1)
                .toArray();

            if (schoolsToSync.length === 0) return;

            const recordsForSupabase = schoolsToSync.map(record => {
                const { needs_sync, created_at, updated_at, local_updated_at, server_updated_at, secret_key, ...rest } = record;
                return rest;
            });

            const { error } = await supabase.from('schools').upsert(recordsForSupabase, { onConflict: 'slug' });

            if (error) throw error;

            await db.schools.bulkUpdate(schoolsToSync.map(record => ({
                key: record.id,
                changes: { needs_sync: 0, server_updated_at: new Date().toISOString() }
            })));

            console.log(`Synced ${schoolsToSync.length} school records.`);
        } catch (error) {
            toast.error('Error syncing schools:', error);
            throw error;
        }
    }
}

export const schoolSyncService = new SchoolSyncService();
