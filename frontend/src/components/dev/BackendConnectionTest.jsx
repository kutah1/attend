/**
 * BackendConnectionTest Component
 * 
 * Development tool for testing backend connectivity
 */

import React, { useState, useEffect } from 'react';
import { testBackendConnection } from '../../services/connectionTest';
import { FiServer, FiCheckCircle, FiXCircle, FiRefreshCw } from 'react-icons/fi';

const BackendConnectionTest = () => {
  const [connectionStatus, setConnectionStatus] = useState({
    isChecking: false,
    isConnected: false,
    lastChecked: null,
    details: null,
    error: null
  });

  const checkConnection = async () => {
    setConnectionStatus(prev => ({ ...prev, isChecking: true }));
    
    try {
      const result = await testBackendConnection();
      
      setConnectionStatus({
        isChecking: false,
        isConnected: result.success,
        lastChecked: new Date(),
        details: result.data || null,
        error: result.success ? null : result.error
      });
    } catch (error) {
      setConnectionStatus({
        isChecking: false,
        isConnected: false,
        lastChecked: new Date(),
        details: null,
        error: error.message
      });
    }
  };

  // Check connection on mount
  useEffect(() => {
    checkConnection();
  }, []);

  return (
    <div className="fixed bottom-4 right-4 bg-white shadow-lg rounded-lg p-4 z-50 max-w-sm border border-gray-200">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-medium flex items-center">
          <FiServer className="mr-2" />
          Backend Connection
        </h3>
        <button
          onClick={checkConnection}
          disabled={connectionStatus.isChecking}
          className={`p-1 rounded ${
            connectionStatus.isChecking
              ? 'bg-gray-100 cursor-not-allowed'
              : 'bg-gray-100 hover:bg-gray-200'
          }`}
        >
          <FiRefreshCw className={connectionStatus.isChecking ? 'animate-spin' : ''} />
        </button>
      </div>
      
      <div className="mb-2 flex items-center">
        <span className="mr-2">Status:</span>
        {connectionStatus.isChecking ? (
          <span className="text-blue-500 flex items-center">
            <FiRefreshCw className="animate-spin mr-1" /> Checking...
          </span>
        ) : connectionStatus.isConnected ? (
          <span className="text-green-500 flex items-center">
            <FiCheckCircle className="mr-1" /> Connected
          </span>
        ) : (
          <span className="text-red-500 flex items-center">
            <FiXCircle className="mr-1" /> Not Connected
          </span>
        )}
      </div>
      
      {connectionStatus.details && (
        <div className="mb-2">
          <div className="text-xs text-gray-500">API Version: {connectionStatus.details.version}</div>
          <div className="text-xs text-gray-500">
            Cloud Sync: {connectionStatus.details.cloud_sync?.available ? 'Available' : 'Unavailable'}
          </div>
        </div>
      )}
      
      {connectionStatus.error && (
        <div className="mt-2 p-2 bg-red-50 border border-red-100 rounded text-xs text-red-600">
          {connectionStatus.error}
        </div>
      )}
      
      {connectionStatus.lastChecked && (
        <div className="mt-2 text-xs text-gray-400">
          Last checked: {connectionStatus.lastChecked.toLocaleTimeString()}
        </div>
      )}
    </div>
  );
};

export default BackendConnectionTest;