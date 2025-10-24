import express from 'express';
import SupabaseService from '../services/supabaseService.js';
import ImprovedSyncService from '../services/improvedSyncService.js';
import TransactionService from '../services/transactionService.js';
import TrackingService from '../services/trackingService.js';
import { getSupabaseStatus } from '../middleware/supabaseMiddleware.js';
import { getDbConnection } from '../config/db.js';

const router = express.Router();

// Initialize sync tracking
ImprovedSyncService.initialize().catch(err => {
  console.error('Failed to initialize sync service:', err);
});

/**
 * Trigger manual sync from local to cloud
 * POST /sync/push
 */
router.post('/push', async (req, res) => {
  try {
    // Check if Supabase is available before attempting sync
    if (!req.isSupabaseAvailable) {
      return res.status(503).json({
        success: false,
        error: 'Cloud sync unavailable',
        message: 'Supabase connection is currently unavailable. Please try again later.'
      });
    }
    
    const result = await ImprovedSyncService.processSyncQueue();
    
    res.json({
      success: true,
      message: 'Sync queue processing completed',
      processed: result.processed,
      success: result.success,
      failed: result.failed
    });
  } catch (error) {
    console.error('Error in sync/push:', error);
    res.status(500).json({ error: 'Failed to sync to cloud', details: error.message });
  }
});

/**
 * Sync a single item to the cloud
 * POST /sync/push/item
 */
router.post('/push/item', async (req, res) => {
  try {
    // Check if Supabase is available before attempting sync
    if (!req.isSupabaseAvailable) {
      return res.status(503).json({
        success: false,
        error: 'Cloud sync unavailable',
        message: 'Supabase connection is currently unavailable. Please try again later.'
      });
    }
    
    const { entity, operation, data } = req.body;
    
    // Validate input
    if (!entity || !operation || !data) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request',
        message: 'Entity, operation, and data are required'
      });
    }
    
    // Track the change to be synced
    await ImprovedSyncService.trackChange(entity, data.id, operation, data);
    
    res.status(200).json({
      success: true,
      message: `Change tracked for sync: ${entity} ${operation}`,
      id: data.id
    });
  } catch (error) {
    console.error('Error in sync/push/item:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to track sync item',
      details: error.message
    });
  }
});

/**
 * Trigger manual sync from cloud to local
 * POST /sync/pull
 */
router.post('/pull', async (req, res) => {
  try {
    // Check if Supabase is available before attempting sync
    if (!req.isSupabaseAvailable) {
      return res.status(503).json({
        success: false,
        error: 'Cloud sync unavailable',
        message: 'Supabase connection is currently unavailable. Please try again later.'
      });
    }
    
    const result = await TransactionService.withTransaction(async (db) => {
      // Get a list of all tables to track changes
      const tables = ['schools', 'classes', 'teachers_local', 'students_local', 'attendance'];
      let changes = {};

      // Get timestamps of last syncs
      for (const table of tables) {
        const row = await db.get(`SELECT MAX(updated_at) as last_sync FROM ${table}`);
        changes[table] = row?.last_sync || new Date(0).toISOString();
      }

      // Pull changes from cloud
      const pullResult = await SupabaseService.syncFromSupabase();
      
      // Track audit for each change
      if (pullResult.conflicts && pullResult.conflicts.length > 0) {
        for (const conflict of pullResult.conflicts) {
          await ImprovedSyncService.trackChange(
            conflict.entity,
            conflict.cloud.id,
            'conflict',
            {
              localVersion: conflict.local,
              cloudVersion: conflict.cloud
            }
          );
        }
      }

      return pullResult;
    });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('Error pulling changes from cloud:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get sync status
 * GET /sync/status
 */
router.get('/status', async (req, res) => {
  const db = await getDbConnection();
  try {
    // Get counts of pending and failed syncs
    const pending = await db.get('SELECT COUNT(*) as count FROM sync_queue WHERE synced = 0');
    const failed = await db.get('SELECT COUNT(*) as count FROM sync_queue WHERE sync_attempts >= 3');
    
    // Get latest sync timestamps
    const lastSync = await db.get(`
      SELECT 
        MAX(last_attempt) as last_attempt,
        COUNT(*) as total_syncs,
        SUM(CASE WHEN synced = 1 THEN 1 ELSE 0 END) as successful_syncs
      FROM sync_queue
    `);

    res.json({
      pendingCount: pending.count,
      failedCount: failed.count,
      lastSyncAttempt: lastSync.last_attempt,
      totalSyncs: lastSync.total_syncs,
      successfulSyncs: lastSync.successful_syncs,
      cloudStatus: {
        available: req.isSupabaseAvailable,
        lastChecked: getSupabaseStatus().lastChecked
      }
    });
  } catch (error) {
    console.error('Error getting sync status:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  } finally {
    await db.close();
  }
});

/**
 * Get sync history
 * GET /sync/history
 */
router.get('/history', async (req, res) => {
  const db = await getDbConnection();
  try {
    const { limit = 100, offset = 0 } = req.query;

    const history = await db.all(`
      SELECT 
        sync_queue.*,
        audit_logs_local.details as audit_details
      FROM sync_queue
      LEFT JOIN audit_logs_local 
        ON sync_queue.record_id = audit_logs_local.entity_id 
        AND sync_queue.table_name = audit_logs_local.entity_type
      ORDER BY sync_queue.created_at DESC
      LIMIT ? OFFSET ?
    `, [limit, offset]);

    res.json({
      success: true,
      history
    });
  } catch (error) {
    console.error('Error getting sync history:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  } finally {
    await db.close();
  }
});

export default router;