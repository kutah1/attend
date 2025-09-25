/**
 * OfflineBanner Component
 * 
 * Displays a persistent banner when the app is in offline mode
 */

import React from 'react';
import { FiWifiOff, FiRefreshCw } from 'react-icons/fi';
import { useServiceStatus } from '../../contexts/ServiceStatusContext';

const OfflineBanner = () => {
  const { isOnline, checkApiStatus } = useServiceStatus();

  // Only show when offline
  if (isOnline) {
    return null;
  }

  return (
    <div className="bg-amber-50 border-b border-amber-200 p-2 text-sm">
      <div className="container mx-auto flex justify-between items-center">
        <div className="flex items-center">
          <FiWifiOff className="text-amber-600 mr-2" />
          <span className="text-amber-800">
            You are currently offline. Changes will be saved locally and synced when you reconnect.
          </span>
        </div>
        <button
          onClick={checkApiStatus}
          className="bg-amber-100 hover:bg-amber-200 text-amber-800 px-2 py-1 rounded flex items-center text-xs"
        >
          <FiRefreshCw className="mr-1" /> Check Connection
        </button>
      </div>
    </div>
  );
};

export default OfflineBanner;