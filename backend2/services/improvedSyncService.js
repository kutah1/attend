import { getDbConnection } from '../config/db.js';
import SupabaseService from './supabaseService.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * ------------------------------------------------------------
 * ImprovedSyncService
 * Handles queue-based synchronization between SQLite and Supabase
 * ------------------------------------------------------------
 */
class ImprovedSyncService {
  // ------------------------------------------------------------
  // Pull all local changes and sync to cloud
  // ------------------------------------------------------------
  static async pullAllChanges() {
    const db = await getDbConnection();
    const startTime = new Date();

    try {
      const tables = ['schools', 'classes', 'teachers_local', 'students_local', 'attendance', 'attendance_queue_local', 'documents_local', 'document_links_local', 'import_staging_local'];
      let successCount = 0;
      let errorCount = 0;

      for (const table of tables) {
        const items = await db.all(`SELECT * FROM ${table}`);
        for (const item of items) {
          try {
            await SupabaseService.syncItem(table.replace('_local', ''), 'upsert', item);
            successCount++;
          } catch (error) {
            errorCount++;
            console.error(`Error syncing item from ${table} with id ${item.id}:`, error);
          }
        }
      }

      await TrackingService.updateSyncMetrics(successCount, errorCount, startTime);

      return {
        processed: successCount + errorCount,
        success: successCount,
        failed: errorCount,
        duration: new Date() - startTime
      };
    } catch (err) {
      console.error('Error pulling all changes:', err);
      throw err;
    }
  }

  // ------------------------------------------------------------
  // Track local changes before syncing
  // ------------------------------------------------------------
  static async trackChange(db, entity, recordId, operation, details = null) {
    try {
      await db.run(
        `INSERT INTO sync_queue 
          (id, table_name, record_id, operation, details, created_at) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [uuidv4(), entity, recordId, operation, JSON.stringify(details), new Date().toISOString()]
      );
    } catch (error) {
      console.error('Error tracking change:', error);
      throw error;
    }
  }

  // ------------------------------------------------------------
  // Process pending syncs
  // ------------------------------------------------------------
  static async processSyncQueue() {
    const db = await getDbConnection();
    const startTime = new Date();

    try {
      const items = await db.all(
        `SELECT * FROM sync_queue
         WHERE synced = 0
           AND (retry_after IS NULL OR retry_after <= ?)
         ORDER BY priority DESC, created_at ASC
         LIMIT 100`,
        [new Date().toISOString()]
      );

      let successCount = 0;
      let errorCount = 0;

      for (const item of items) {
        try {
          const entityData = await this.getEntityData(db, item.table_name, item.record_id);

          if (!entityData) {
            console.warn(`No data found for ${item.table_name} with id ${item.record_id}`);
            await db.run(
              'UPDATE sync_queue SET synced = 1, last_attempt = ? WHERE id = ?',
              [new Date().toISOString(), item.id]
            );
            continue;
          }

          // Sync to Supabase
          await SupabaseService.syncItem(item.table_name, item.operation, entityData);

          // Mark as synced
          await db.run(
            'UPDATE sync_queue SET synced = 1, last_attempt = ? WHERE id = ?',
            [new Date().toISOString(), item.id]
          );

          // Create audit log
          await this.createAuditLog(db, {
            school_id: entityData.school_id,
            entity_type: item.table_name,
            entity_id: item.record_id,
            action: item.operation,
            actor: entityData.teacher_code || 'system',
            details: item.details
          });

          successCount++;
        } catch (error) {
          errorCount++;
          await db.run(
            'UPDATE sync_queue SET sync_attempts = sync_attempts + 1, sync_error = ?, last_attempt = ? WHERE id = ?',
            [error.message, new Date().toISOString(), item.id]
          );
        }
      }

      // ✅ Log metrics (non-blocking)
      await TrackingService.updateSyncMetrics(successCount, errorCount, startTime);

      return {
        processed: items.length,
        success: successCount,
        failed: errorCount,
        duration: new Date() - startTime
      };
    } catch (err) {
      console.error('Error processing sync queue:', err);
      throw err;
    }
  }

  // ------------------------------------------------------------
  // Retrieve local record for sync
  // ------------------------------------------------------------
  static async getEntityData(db, entityType, recordId) {
    const tableMap = {
      schools: 'schools',
      classes: 'classes',
      teachers_cloud: 'teachers_local',
      students_cloud: 'students_local',
      attendance: 'attendance',
      attendance_queue: 'attendance_queue_local',
      usage_counters: 'usage_counters'
    };

    const tableName = tableMap[entityType];
    if (!tableName) throw new Error(`Unknown entity type: ${entityType}`);

    return db.get(`SELECT * FROM ${tableName} WHERE id = ?`, [recordId]);
  }

  // ------------------------------------------------------------
  // Create local + cloud audit log
  // ------------------------------------------------------------
  static async createAuditLog(db, logData) {
    try {
      await db.run(
        `INSERT INTO audit_logs_local 
         (id, school_id, entity_type, entity_id, action, actor, details, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuidv4(),
          logData.school_id,
          logData.entity_type,
          logData.entity_id,
          logData.action,
          logData.actor,
          JSON.stringify(logData.details),
          new Date().toISOString()
        ]
      );

      // Push to Supabase asynchronously
      // SupabaseService.syncAuditLog?.({
      //   id: uuidv4(),
      //   school_id: logData.school_id,
      //   entity_type: logData.entity_type,
      //   entity_id: logData.entity_id,
      //   action: logData.action,
      //   actor: logData.actor,
      //   details: logData.details,
      //   created_at: new Date().toISOString()
      // }).catch(err => console.error('Error syncing audit log to Supabase:', err.message));
    } catch (error) {
      console.error('Error creating audit log:', error);
    }
  }

  // ------------------------------------------------------------
  // Initialize required tables
  // ------------------------------------------------------------
  static async initialize() {
    const db = await getDbConnection();
    try {
      await db.exec(`
        CREATE TABLE IF NOT EXISTS sync_queue (
          id TEXT PRIMARY KEY,
          table_name TEXT NOT NULL,
          record_id TEXT NOT NULL,
          operation TEXT NOT NULL CHECK(operation IN ('insert','update','delete')),
          details TEXT,
          created_at TEXT NOT NULL,
          synced INTEGER DEFAULT 0,
          sync_error TEXT,
          sync_attempts INTEGER DEFAULT 0,
          last_attempt TEXT,
          priority INTEGER DEFAULT 0,
          retry_after TEXT
        );
      `);

      await db.exec(`
        CREATE TABLE IF NOT EXISTS audit_logs_local (
          id TEXT PRIMARY KEY,
          school_id TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          action TEXT NOT NULL,
          actor TEXT NOT NULL,
          details TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
        );
      `);

      await db.exec(`
        CREATE TABLE IF NOT EXISTS sync_metrics (
          id TEXT PRIMARY KEY,
          sync_date TEXT NOT NULL,
          success_count INTEGER DEFAULT 0,
          failure_count INTEGER DEFAULT 0,
          duration_ms INTEGER,
          created_at TEXT NOT NULL
        );
      `);

      // Create indexes
      await db.exec(`
        CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON sync_queue(synced);
        CREATE INDEX IF NOT EXISTS idx_sync_queue_table ON sync_queue(table_name, record_id);
        CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs_local(entity_type, entity_id);
        CREATE INDEX IF NOT EXISTS idx_audit_logs_school ON audit_logs_local(school_id);
        CREATE INDEX IF NOT EXISTS idx_sync_metrics_date ON sync_metrics(sync_date);
      `);

      console.log('✅ Sync service tables initialized successfully');
    } catch (err) {
      console.error('Error initializing sync service tables:', err);
      throw err;
    }
  }
}

/**
 * ------------------------------------------------------------
 * Internal TrackingService (for sync_metrics)
 * ------------------------------------------------------------
 */
class TrackingService {
  static async updateSyncMetrics(successCount, errorCount, startTime) {
    try {
      const db = await getDbConnection();
      const now = new Date();
      const durationMs = now - startTime;

      await db.run(
        `INSERT INTO sync_metrics 
         (id, sync_date, success_count, failure_count, duration_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [uuidv4(), now.toISOString(), successCount, errorCount, durationMs, now.toISOString()]
      );
    } catch (err) {
      console.error('Error updating sync metrics:', err);
    }
  }
}

export default ImprovedSyncService;
