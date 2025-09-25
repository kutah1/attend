/**
 * Custom React hook for sync status
 * 
 * Provides access to sync status and operations from components
 */

import { useState, useEffect, useCallback } from 'react';
import syncWorker from './syncWorker';

/**
 * Hook for using sync functionality in components
 * @returns {Object} Sync status and methods
 */
export const useSyncStatus = () => {
  const [status, setStatus] = useState({
    pendingChanges: 0,
    lastSync: null,
    isSyncing: false,
    isOnline: navigator.onLine,
    cloudAvailable: false
  });

  // Update status from sync worker
  const updateStatus = useCallback(async () => {
    const currentStatus = await syncWorker.getStatus();
    setStatus(currentStatus);
  }, []);

  // Handle manual sync
  const manualSync = useCallback(async () => {
    return await syncWorker.sync();
  }, []);

  // Initialize sync worker
  useEffect(() => {
    // Initialize sync worker
    syncWorker.init();
    
    // Get initial status
    updateStatus();
    
    // Listen for sync status updates
    const handleSyncStatusUpdate = (event) => {
      setStatus(prev => ({
        ...prev,
        ...event.detail
      }));
    };
    
    // Listen for online/offline status
    const handleOnline = () => {
      setStatus(prev => ({
        ...prev,
        isOnline: true
      }));
    };
    
    const handleOffline = () => {
      setStatus(prev => ({
        ...prev,
        isOnline: false,
        cloudAvailable: false
      }));
    };
    
    // Add event listeners
    window.addEventListener('syncStatusUpdate', handleSyncStatusUpdate);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Set up interval to periodically update status
    const statusInterval = setInterval(updateStatus, 30000);
    
    // Clean up
    return () => {
      window.removeEventListener('syncStatusUpdate', handleSyncStatusUpdate);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(statusInterval);
    };
  }, [updateStatus]);

  return {
    ...status,
    manualSync,
    updateStatus
  };
};

export default useSyncStatus;