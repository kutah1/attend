/**
 * SyncStatusIndicator Component
 * 
 * Displays the current sync status with visual indicators
 */

import React from 'react';
import { useSyncStatus } from '../services/useSyncStatus';
import { FiCloud, FiCloudOff, FiLoader, FiCheck, FiWifi, FiWifiOff } from 'react-icons/fi';
import { formatDistanceToNow } from 'date-fns';

const SyncStatusIndicator = () => {
  const { 
    isOnline, 
    cloudAvailable, 
    isSyncing, 
    pendingChanges, 
    lastSync, 
    manualSync,
    updateStatus 
  } = useSyncStatus();

  // Format last sync time
  const formattedLastSync = lastSync 
    ? formatDistanceToNow(new Date(lastSync), { addSuffix: true })
    : 'Never';

  // Handle manual sync button click
  const handleSyncClick = async () => {
    if (!isOnline || isSyncing) return;
    
    try {
      await manualSync();
      updateStatus();
    } catch (error) {
      console.error('Sync error:', error);
    }
  };

  return (
    <div className="flex items-center space-x-2 text-sm">
      {/* Online status indicator */}
      <div className="flex items-center" title={isOnline ? "Online" : "Offline"}>
        {isOnline 
          ? <FiWifi className="text-green-500" /> 
          : <FiWifiOff className="text-red-500" />}
      </div>
      
      {/* Cloud status indicator */}
      <div className="flex items-center" title={cloudAvailable ? "Cloud Available" : "Cloud Unavailable"}>
        {cloudAvailable 
          ? <FiCloud className="text-blue-500" /> 
          : <FiCloudOff className="text-gray-500" />}
      </div>
      
      {/* Sync status */}
      <div className="flex items-center">
        {isSyncing ? (
          <FiLoader className="animate-spin text-blue-500" title="Syncing..." />
        ) : pendingChanges > 0 ? (
          <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-full">
            {pendingChanges} pending
          </span>
        ) : (
          <FiCheck className="text-green-500" title="All changes synced" />
        )}
      </div>
      
      {/* Last sync time */}
      <span className="text-xs text-gray-600" title="Last successful sync">
        {formattedLastSync}
      </span>
      
      {/* Manual sync button */}
      <button
        onClick={handleSyncClick}
        disabled={!isOnline || isSyncing}
        className={`text-xs px-2 py-1 rounded ${
          isOnline && !isSyncing
            ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
            : 'bg-gray-100 text-gray-400 cursor-not-allowed'
        }`}
        title={
          !isOnline 
            ? "Cannot sync while offline" 
            : isSyncing 
              ? "Sync in progress" 
              : "Sync now"
        }
      >
        Sync Now
      </button>
    </div>
  );
};

export default SyncStatusIndicator;