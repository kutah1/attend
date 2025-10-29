import { db } from '../db';
import axios from 'axios';
import { BehaviorSubject } from 'rxjs';
import { toast } from 'sonner';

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

      // ✅ FIXED: remove `/api` prefix — backend route is `/sync/pull`
      const response = await backendApi.get('/sync/pull', {
        params: {
          lastSyncAt,
          schoolId,
        },
      });

      const { data, newSyncAt } = response.data;

      for (const table in data) {
        if (db[table]) {
          await db[table].bulkPut(data[table]);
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

  async pushChangesToBackend() {
    const changesToPush = [];
    const SYNCED_TABLES = [
      'schools',
      'classes',
      'teachers_local',
      'students_local',
      'attendance',
      'documents_local',
      'document_links_local',
      'import_staging_local',
      'attendance_queue_local',
      'audit_logs_local',
    ];

    for (const tableName of SYNCED_TABLES) {
      const table = db[tableName];
      if (table) {
        const recordsToSync = await table.where('needs_sync').equals(1).toArray();
        recordsToSync.forEach((record) => {
          changesToPush.push({
            type: record.id ? 'update' : 'create',
            table: tableName,
            record,
          });
        });
      }
    }

    if (changesToPush.length === 0) return;

    try {
      // ✅ FIXED: remove `/api` prefix — backend route is `/sync/push`
      const response = await backendApi.post('/sync/push', { changes: changesToPush });
      const results = response.data;

      for (const result of results) {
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
      }

      toast.success('Pushed changes to local backend.');
    } catch (error) {
      console.error('Error pushing to backend:', error);
      toast.error('Error pushing changes to local backend: ' + error.message);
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
