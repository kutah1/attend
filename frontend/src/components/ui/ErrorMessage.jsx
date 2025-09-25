/**
 * ErrorMessage Component
 * 
 * Reusable component for displaying error messages with optional retry functionality
 */

import React from 'react';
import { FiAlertTriangle, FiRefreshCw } from 'react-icons/fi';

const ErrorMessage = ({ 
  message = 'An error occurred', 
  details = null, 
  onRetry = null 
}) => {
  return (
    <div className="bg-red-50 border border-red-200 rounded-md p-4 my-3">
      <div className="flex items-center">
        <FiAlertTriangle className="text-red-500 mr-3 text-lg" />
        <div className="flex-1">
          <p className="font-medium text-red-800">{message}</p>
          {details && (
            <p className="text-sm text-red-700 mt-1">{details}</p>
          )}
        </div>
        {onRetry && (
          <button 
            onClick={onRetry}
            className="flex items-center bg-white border border-red-300 text-red-700 px-3 py-1 rounded hover:bg-red-50 text-sm"
          >
            <FiRefreshCw className="mr-1" /> Retry
          </button>
        )}
      </div>
    </div>
  );
};

export default ErrorMessage;