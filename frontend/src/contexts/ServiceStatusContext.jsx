/**
 * ServiceStatusContext
 * 
 * Context provider for service and API status information across the app
 */

import React, { createContext, useState, useEffect, useCallback, useContext } from 'react';
import apiClient from '../services/apiClient';
import { useSyncStatus } from '../services/useSyncStatus';
import { toast } from 'react-toastify';

// Create context
const ServiceStatusContext = createContext(null);

// Provider component
export const ServiceStatusProvider = ({ children }) => {
  const [apiStatus, setApiStatus] = useState({
    isChecking: false,
    isAvailable: false,
    lastChecked: null
  });

  const syncStatus = useSyncStatus();

  // Check API availability
  const checkApiStatus = useCallback(async () => {
    if (!navigator.onLine) {
      setApiStatus(prev => ({
        ...prev,
        isAvailable: false,
        lastChecked: new Date()
      }));
      return false;
    }

    setApiStatus(prev => ({ ...prev, isChecking: true }));
    try {
      // Use the health endpoint to check API status
      console.log('Checking API health at:', apiClient.defaults.baseURL + '/health');
      const response = await apiClient.get('/health');
      
      // Log the response for debugging
      console.log('API health check response:', response.data);
      
      setApiStatus({
        isChecking: false,
        isAvailable: true,
        lastChecked: new Date(),
        cloudAvailable: response.data?.cloud_sync?.available || false,
        version: response.data?.version
      });
      return true;
    } catch (error) {
      console.error('API health check failed:', error);
      setApiStatus({
        isChecking: false,
        isAvailable: false,
        lastChecked: new Date()
      });
      return false;
    }
  }, []);

  // Check API status on mount and when online status changes
  useEffect(() => {
    checkApiStatus();
    
    const handleOnline = () => {
      toast.info('You are back online');
      checkApiStatus();
    };
    
    const handleOffline = () => {
      toast.warn('You are offline. Changes will be saved locally');
      setApiStatus(prev => ({
        ...prev,
        isAvailable: false
      }));
    };
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Check API status periodically
    const interval = setInterval(checkApiStatus, 60000);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [checkApiStatus]);

  // Combine API status with sync status
  const serviceStatus = {
    ...apiStatus,
    ...syncStatus,
    checkApiStatus
  };

  return (
    <ServiceStatusContext.Provider value={serviceStatus}>
      {children}
    </ServiceStatusContext.Provider>
  );
};

// Custom hook to use the context
export const useServiceStatus = () => {
  const context = useContext(ServiceStatusContext);
  if (!context) {
    throw new Error('useServiceStatus must be used within a ServiceStatusProvider');
  }
  return context;
};

export default ServiceStatusContext;