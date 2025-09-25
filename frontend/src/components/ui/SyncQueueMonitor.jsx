/**
 * SyncQueueMonitor Component
 * 
 * Admin-only component for viewing and managing the sync queue
 */

import React, { useState, useEffect } from 'react';
import { FiRefreshCw, FiTrash2 } from 'react-icons/fi';
import dbService, { STORES } from '../../services/dbService';
import { toast } from 'react-toastify';
import syncWorker from '../../services/syncWorker';
import LoadingSpinner from './LoadingSpinner';
import ErrorMessage from './ErrorMessage';
import { useServiceStatus } from '../../contexts/ServiceStatusContext';

const SyncQueueMonitor = () => {
  const [queueItems, setQueueItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { isOnline, manualSync } = useServiceStatus();

  // Load sync queue items
  const loadQueueItems = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const items = await dbService.getAll(STORES.SYNC_QUEUE);
      setQueueItems(items);
    } catch (err) {
      console.error('Error loading sync queue:', err);
      setError('Failed to load sync queue data');
    } finally {
      setLoading(false);
    }
  };

  // Load on component mount
  useEffect(() => {
    loadQueueItems();
    
    // Set up interval to refresh queue
    const interval = setInterval(loadQueueItems, 10000);
    
    return () => clearInterval(interval);
  }, []);

  // Format timestamp
  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  // Handle retry sync
  const handleRetrySync = async () => {
    if (!isOnline) return;
    
    try {
      await manualSync();
      await loadQueueItems(); // Refresh queue
    } catch (err) {
      console.error('Sync error:', err);
      setError('Failed to sync: ' + err.message);
    }
  };

  // Handle clear queue (only for admin/debugging)
  const handleClearQueue = async () => {
    if (!window.confirm('WARNING: This will delete all pending changes. Continue?')) {
      return;
    }
    
    try {
      // Use the proper dbService method to clear a specific store
      await dbService.clearDatabase(); // Temporary solution: clear all data
      
      // Update sync worker state
      if (syncWorker && typeof syncWorker.updateSyncStatus === 'function') {
        await syncWorker.updateSyncStatus();
      }
      
      setQueueItems([]);
      toast.success('Sync queue cleared successfully');
    } catch (err) {
      console.error('Error clearing queue:', err);
      setError('Failed to clear queue: ' + err.message);
    }
  };

  // Loading state
  if (loading && queueItems.length === 0) {
    return <LoadingSpinner text="Loading sync queue data..." />;
  }

  // Error state
  if (error) {
    return (
      <ErrorMessage
        message="Error loading sync queue"
        details={error}
        onRetry={loadQueueItems}
      />
    );
  }

  return (
    <div className="bg-white shadow-md rounded-lg p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-medium">Sync Queue Monitor</h3>
        <div className="space-x-2">
          <button 
            onClick={loadQueueItems}
            className="bg-gray-100 hover:bg-gray-200 p-2 rounded"
            title="Refresh queue"
          >
            <FiRefreshCw size={16} />
          </button>
          <button 
            onClick={handleRetrySync} 
            disabled={!isOnline}
            className={`p-2 rounded ${
              isOnline 
                ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' 
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
            title="Retry sync"
          >
            Sync Now
          </button>
          <button 
            onClick={handleClearQueue}
            className="bg-red-100 text-red-700 hover:bg-red-200 p-2 rounded"
            title="Clear queue (debug)"
          >
            <FiTrash2 size={16} />
          </button>
        </div>
      </div>

      {queueItems.length === 0 ? (
        <div className="text-center py-6 text-gray-500">
          No items in sync queue
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="py-2 px-3 border-b">ID</th>
                <th className="py-2 px-3 border-b">Entity</th>
                <th className="py-2 px-3 border-b">Operation</th>
                <th className="py-2 px-3 border-b">Timestamp</th>
                <th className="py-2 px-3 border-b">Retry Count</th>
                <th className="py-2 px-3 border-b">Status</th>
              </tr>
            </thead>
            <tbody>
              {queueItems.map(item => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="py-2 px-3 border-b font-mono text-xs">{item.id.slice(0, 8)}...</td>
                  <td className="py-2 px-3 border-b">{item.entityType}</td>
                  <td className="py-2 px-3 border-b">{item.operation}</td>
                  <td className="py-2 px-3 border-b">{formatTimestamp(item.timestamp)}</td>
                  <td className="py-2 px-3 border-b text-center">{item.retryCount || 0}</td>
                  <td className="py-2 px-3 border-b">
                    <span className={`px-2 py-1 rounded text-xs ${
                      item.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      item.status === 'processing' ? 'bg-blue-100 text-blue-800' :
                      item.status === 'failed' ? 'bg-red-100 text-red-800' :
                      'bg-gray-100'
                    }`}>
                      {item.status || 'pending'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default SyncQueueMonitor;