import { useContext } from 'react';
import ServiceStatusContext from '../contexts/ServiceStatusContext';

export const useServiceStatus = () => {
  const context = useContext(ServiceStatusContext);
  if (!context) {
    throw new Error('useServiceStatus must be used within a ServiceStatusProvider');
  }
  return context;
};