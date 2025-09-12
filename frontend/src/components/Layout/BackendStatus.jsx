// BackendStatus.jsx
// Component to show backend connection status

import React from 'react';
import { useAuth } from '../../contexts/AuthContext';

const BackendStatus = () => {
  const { isBackendAvailable } = useAuth();

  if (isBackendAvailable === null) {
    return (
      <div className="flex items-center space-x-2 text-yellow-600">
        <span className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></span>
        <span className="text-sm">Checking backend...</span>
      </div>
    );
  }

  if (isBackendAvailable) {
    return (
      <div className="flex items-center space-x-2 text-green-600">
        <span className="w-2 h-2 bg-green-500 rounded-full"></span>
        <span className="text-sm">Backend connected</span>
      </div>
    );
  }

  return (
    <div className="flex items-center space-x-2 text-amber-600">
      <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
      <span className="text-sm">Using local data</span>
    </div>
  );
};

export default BackendStatus;
