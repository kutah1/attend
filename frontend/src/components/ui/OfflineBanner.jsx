/**
 * OfflineBanner Component
 * 
 * Displays a persistent banner when the app is in offline mode
 */

import React from 'react';
import { FiWifiOff, FiRefreshCw } from 'react-icons/fi';
import { useServiceStatus } from '../../contexts/ServiceStatusContext';
import ThemeToggle from './ThemeToggle';

const OfflineBanner = () => {
  const { isOnline, checkApiStatus } = useServiceStatus();

  // Only show when offline
  if (isOnline) {
    return null;
  }

  return (
    <div className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800/30 p-2 text-sm">
      <div className="container mx-auto flex justify-between items-center">
        <div className="flex items-center">
          <FiWifiOff className="text-amber-600 dark:text-amber-500 mr-2" />
          <span className="text-amber-800 dark:text-amber-300">
            You are currently offline. Changes will be saved locally and synced when you reconnect.
          </span>
        </div>
        <div className="flex items-center space-x-4">
          <button
            onClick={checkApiStatus}
            className="bg-amber-100 hover:bg-amber-200 dark:bg-amber-800/30 dark:hover:bg-amber-800/50 text-amber-800 dark:text-amber-300 px-2 py-1 rounded flex items-center text-xs transition-colors"
          >
            <FiRefreshCw className="mr-1" /> Check Connection
          </button>
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
};

export default OfflineBanner;