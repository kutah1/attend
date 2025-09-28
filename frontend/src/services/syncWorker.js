/**
 * Background Sync Worker
 * 
 * Handles synchronization between local IndexedDB and cloud storage
 * Runs periodically in the background to ensure data consistency
 */

import dbService, { STORES } from './dbService';
import syncService from './syncService';
import { toast } from 'sonner';

// Constants for sync operations
const SYNC_INTERVAL = 60000; // 1 minute
const MAX_RETRY_ATTEMPTS = 5;
const RETRY_DELAY = 5000; // 5 seconds initially, will increase with backoff

// State variables
let isSyncing = false;
let syncInterval = null;
let lastSyncTime = null;
let pendingChanges = 0;
let isInitialized = false;

/**
 * Initialize the sync worker
 * @returns {Promise<void>}
 */
const initSyncWorker = async () => {
  if (isInitialized) {
    return;
  }
  
  try {
    // Check sync status initially
    await updateSyncStatus();
    
    // Start periodic sync
    startPeriodicSync();
    
    // Listen for online/offline events
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    console.log('Sync worker initialized');
    isInitialized = true;
  } catch (error) {
    console.error('Failed to initialize sync worker:', error);
  }
};

/**
 * Start periodic sync
 */
const startPeriodicSync = () => {
  if (syncInterval) {
    clearInterval(syncInterval);
  }
  
  syncInterval = setInterval(() => {
    if (navigator.onLine && pendingChanges > 0 && !isSyncing) {
      console.log('Running periodic sync...');
      performSync();
    }
  }, SYNC_INTERVAL);
  
  console.log('Periodic sync started');
};

/**
 * Stop periodic sync
 */
const stopPeriodicSync = () => {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
    console.log('Periodic sync stopped');
  }
};

/**
 * Handle device coming online
 */
const handleOnline = () => {
  console.log('Device is online');
  
  // Notify user
  toast.success('You are back online. Syncing data...');
  
  // Perform sync immediately if there are pending changes
  if (pendingChanges > 0 && !isSyncing) {
    performSync();
  }
  
  // Restart periodic sync if not running
  if (!syncInterval) {
    startPeriodicSync();
  }
};

/**
 * Handle device going offline
 */
const handleOffline = () => {
  console.log('Device is offline');
  
  // Notify user
  toast.warning('You are offline. Changes will be saved locally.');
  
  // Stop periodic sync
  stopPeriodicSync();
};

/**
 * Update sync status
 * @returns {Promise<Object>} Sync status
 */
const updateSyncStatus = async () => {
  try {
    // Get pending changes count from IndexedDB
    const queue = await dbService.getSyncQueue();
    pendingChanges = queue.length;
    
    // If online, also check server status
    const isOnline = navigator.onLine;
    let cloudAvailable = false;
    
    if (isOnline) {
      try {
        const status = await syncService.getSyncStatus();
        cloudAvailable = status.cloud?.available || false;
      } catch (error) {
        console.log('Error getting cloud status:', error);
      }
    }
    
    const status = {
      pendingChanges,
      lastSync: lastSyncTime,
      isSyncing,
      isOnline,
      cloudAvailable
    };
    
    // Dispatch status update to listeners
    dispatchSyncStatusUpdate(status);
    
    return status;
  } catch (error) {
    console.error('Error updating sync status:', error);
    throw error;
  }
};

/**
 * Dispatch sync status update event
 * @param {Object} status - Sync status
 */
const dispatchSyncStatusUpdate = (status) => {
  const event = new CustomEvent('syncStatusUpdate', { detail: status });
  window.dispatchEvent(event);
};

/**
 * Perform sync with exponential backoff for retries
 * @returns {Promise<boolean>} Success status
 */
const performSync = async () => {
  if (isSyncing) {
    return false;
  }
  
  isSyncing = true;
  dispatchSyncStatusUpdate({ isSyncing: true });
  
  try {
    console.log('Starting sync process...');
    
    // Get sync queue items
    const queue = await dbService.getSyncQueue();
    
    if (queue.length === 0) {
      console.log('No items to sync');
      lastSyncTime = new Date();
      isSyncing = false;
      await updateSyncStatus();
      return true;
    }
    
    // Group items by entity type to maintain proper sync order
    const entityGroups = groupQueueByEntity(queue);
    
    // Sync in correct order (schools > classes > teachers > students > attendance)
    const syncOrder = [
      STORES.SCHOOLS,
      STORES.CLASSES, 
      STORES.TEACHERS, 
      STORES.STUDENTS, 
      STORES.ATTENDANCE,
      STORES.AUDIT_LOGS
    ];
    
    let syncedCount = 0;
    const errors = [];
    
    for (const entityType of syncOrder) {
      const items = entityGroups[entityType] || [];
      
      if (items.length === 0) {
        continue;
      }
      
      console.log(`Syncing ${items.length} ${entityType}...`);
      
      for (const item of items) {
        try {
          await syncItem(item);
          syncedCount++;
          
          // Remove from sync queue
          await dbService.removeFromSyncQueue(item.id);
        } catch (error) {
          console.error(`Error syncing ${entityType} (ID: ${item.id}):`, error);
          
          // Increment attempts
          const attempts = (item.attempts || 0) + 1;
          await dbService.updateSyncQueueAttempts(item.id, attempts);
          
          errors.push({
            entity: entityType,
            id: item.id,
            error: error.message || 'Sync failed'
          });
          
          // If max retries reached, remove from queue
          if (attempts >= MAX_RETRY_ATTEMPTS) {
            await dbService.removeFromSyncQueue(item.id);
            
            // Notify user about sync failure
            toast.error(`Failed to sync ${entityType} after multiple attempts.`);
          }
        }
      }
    }
    
    console.log(`Sync completed: ${syncedCount} items synced, ${errors.length} errors`);
    
    // After pushing local changes, pull any cloud changes
    if (navigator.onLine) {
      try {
        await syncService.pullFromCloud();
      } catch (error) {
        console.error('Error pulling cloud changes:', error);
      }
    }
    
    // Update last sync time
    lastSyncTime = new Date();
    
    // Show summary notification if needed
    if (syncedCount > 0) {
      toast.success(`Synced ${syncedCount} items successfully`);
    }
    
    if (errors.length > 0) {
      toast.error(`Failed to sync ${errors.length} items. Will retry later.`);
    }
    
    return syncedCount > 0 && errors.length === 0;
  } catch (error) {
    console.error('Sync process failed:', error);
    toast.error('Sync failed. Will try again later.');
    return false;
  } finally {
    isSyncing = false;
    await updateSyncStatus();
  }
};

/**
 * Group queue items by entity type
 * @param {Array} queue - Sync queue items
 * @returns {Object} Grouped items
 */
const groupQueueByEntity = (queue) => {
  return queue.reduce((groups, item) => {
    const entity = item.entity;
    if (!groups[entity]) {
      groups[entity] = [];
    }
    groups[entity].push(item);
    return groups;
  }, {});
};

/**
 * Sync a single item
 * @param {Object} item - Sync queue item
 * @returns {Promise<void>}
 */
const syncItem = async (item) => {
  const { entity, operation, data, id } = item;
  
  try {
    switch (operation) {
      case 'create':
        // Handle create operation
        await handleCreateOperation(entity, data);
        break;
      
      case 'update':
        // Handle update operation
        await handleUpdateOperation(entity, data);
        break;
      
      case 'delete':
        // Handle delete operation
        await handleDeleteOperation(entity, data);
        break;
      
      default:
        throw new Error(`Unknown operation: ${operation}`);
    }
    
    // Mark as synced in local DB
    await dbService.markAsSynced(entity, data.id || id);
  } catch (error) {
    console.error(`Error syncing ${entity}:`, error);
    throw error;
  }
};

/**
 * Handle create operation
 * @param {string} entity - Entity type
 * @param {Object} data - Entity data
 * @returns {Promise<void>}
 */
const handleCreateOperation = async (entity, data) => {
  console.log(`Syncing create operation for ${entity}:`, data.id || data);
  
  // Send the entity and data to the backend for specific entity handling
  const payload = {
    entity,
    operation: 'create',
    data
  };
  
  const serverResponse = await syncService.pushItemToCloud(payload);
  
  // Assuming serverResponse contains the server-generated ID
  if (serverResponse && serverResponse.result && serverResponse.result.id) {
    // Delete the temporary local record
    await dbService.delete(entity, data.id, false);
    
    // Add the server-generated record to the local DB
    await dbService.add(
      entity,
      {
        ...data,
        id: serverResponse.result.id, // Use server-generated ID
        synced: true
      },
      false // Do not add to sync queue again
    );
  }
};

/**
 * Handle update operation
 * @param {string} entity - Entity type
 * @param {Object} data - Entity data
 * @returns {Promise<void>}
 */
const handleUpdateOperation = async (entity, data) => {
  console.log(`Syncing update operation for ${entity}:`, data.id || data);
  
  // Send the entity and data to the backend for specific entity handling
  const payload = {
    entity,
    operation: 'update',
    data
  };
  
  await syncService.pushItemToCloud(payload);
};

/**
 * Handle delete operation
 * @param {string} entity - Entity type
 * @param {Object} data - Entity data
 * @returns {Promise<void>}
 */
const handleDeleteOperation = async (entity, data) => {
  console.log(`Syncing delete operation for ${entity}:`, data.id || data);
  
  // Send the entity and data to the backend for specific entity handling
  const payload = {
    entity,
    operation: 'delete',
    data
  };
  
  await syncService.pushItemToCloud(payload);
};

/**
 * Manually trigger a sync operation
 * @returns {Promise<boolean>} Success status
 */
const manualSync = async () => {
  if (isSyncing) {
    toast.info('Sync already in progress...');
    return false;
  }
  
  if (!navigator.onLine) {
    toast.warning('You are offline. Cannot sync now.');
    return false;
  }
  
  toast.info('Starting sync...');
  return await performSync();
};

/**
 * Reset sync state (for admin/debugging)
 */
const resetSyncState = async () => {
  isSyncing = false;
  lastSyncTime = null;
  pendingChanges = 0;
  
  // Stop and restart sync
  stopPeriodicSync();
  startPeriodicSync();
  
  // Update status
  await updateSyncStatus();
  
  return { success: true };
};

// Sync worker API
const syncWorker = {
  init: initSyncWorker,
  start: startPeriodicSync,
  stop: stopPeriodicSync,
  sync: manualSync,
  getStatus: updateSyncStatus,
  isSyncing: () => isSyncing,
  getLastSyncTime: () => lastSyncTime,
  getPendingChanges: () => pendingChanges,
  resetSyncState
};

export default syncWorker;