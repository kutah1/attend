import express from 'express';
import ConflictResolver from '../services/conflictResolver.js';
import SupabaseService from '../services/supabaseService.js';
import AuditService from '../services/auditService.js';
import { getSupabaseStatus } from '../middleware/supabaseMiddleware.js';
import { getDbConnection } from '../config/db.js';

const router = express.Router();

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
    
    const result = await SupabaseService.syncPendingChanges();
    
    // Check if there were any failures
    if (result.failed > 0) {
      res.status(207).json({
        success: result.success,
        message: 'Sync to cloud completed with some errors',
        total: result.total,
        synced: result.synced,
        failed: result.failed,
        by_entity: result.by_entity,
        errors: result.errors
      });
    } else {
      res.status(200).json({
        success: true,
        message: 'Sync to cloud completed',
        total: result.total,
        synced: result.synced,
        by_entity: result.by_entity
      });
    }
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
    
    // Use Supabase service to sync this specific item
    const result = await SupabaseService.syncItem(entity, operation, data);
    
    // Log the action
    await AuditService.logSync({
      entity,
      action: `SYNC_${operation.toUpperCase()}`,
      details: `Synced ${entity} with ID ${data.id || JSON.stringify(data)}`
    });
    
    res.status(200).json({
      success: true,
      message: `Successfully synced ${entity}`,
      result
    });
  } catch (error) {
    console.error('Error in sync/push/item:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to sync item to cloud',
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
    
    const result = await ConflictResolver.syncFromCloud();
    
    if (result.conflicts && result.conflicts.length > 0) {
      res.status(200).json({
        success: true,
        message: 'Sync from cloud completed with conflicts',
        conflicts: result.conflicts.length,
        details: result.conflicts
      });
    } else {
      res.status(200).json({
        success: true,
        message: 'Sync from cloud completed successfully'
      });
    }
  } catch (error) {
    console.error('Error in sync/pull:', error);
    res.status(500).json({ error: 'Failed to sync from cloud', details: error.message });
  }
});

/**
 * Get sync status
 * GET /sync/status
 */
router.get('/status', async (req, res) => {
  try {
    // Get the current Supabase connection status
    const supabaseStatus = getSupabaseStatus();
    
    // Get pending sync items count (if needed)
    const db = await getDbConnection();
    const pendingCount = await db.get('SELECT COUNT(*) as count FROM audit_logs');
    await db.close();
    
    res.status(200).json({
      success: true,
      cloud: {
        available: supabaseStatus.available,
        last_checked: supabaseStatus.lastChecked
      },
      pending_changes: pendingCount ? pendingCount.count : 0,
      status: supabaseStatus.available ? 'ready' : 'offline'
    });
  } catch (error) {
    console.error('Error in sync/status:', error);
    res.status(500).json({ error: 'Failed to get sync status', details: error.message });
  }
});

export default router;