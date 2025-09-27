/**
 * ErrorMessage Component
 * 
 * Reusable component for displaying error messages with optional retry functionality
 * Updated to use Lucide icons and match our design system
 */

import React from 'react';
import { AlertTriangle, RefreshCw, AlertCircle, Info } from 'lucide-react';
import { Button } from './button';

const ErrorMessage = ({ 
  message = 'An error occurred', 
  details = null, 
  onRetry = null,
  variant = 'error', // error, warning, info
  className = '' 
}) => {
  const variantStyles = {
    error: {
      bg: 'bg-red-50',
      border: 'border-red-200',
      text: 'text-red-800',
      detailsText: 'text-red-700',
      icon: <AlertCircle className="text-red-500 h-5 w-5 mr-3" />
    },
    warning: {
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      text: 'text-amber-800',
      detailsText: 'text-amber-700',
      icon: <AlertTriangle className="text-amber-500 h-5 w-5 mr-3" />
    },
    info: {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      text: 'text-blue-800',
      detailsText: 'text-blue-700',
      icon: <Info className="text-blue-500 h-5 w-5 mr-3" />
    }
  };

  const styles = variantStyles[variant] || variantStyles.error;

  return (
    <div className={`${styles.bg} border ${styles.border} rounded-md p-4 my-3 ${className}`}>
      <div className="flex items-center">
        {styles.icon}
        <div className="flex-1">
          <p className={`font-medium ${styles.text}`}>{message}</p>
          {details && (
            <p className={`text-sm ${styles.detailsText} mt-1`}>{details}</p>
          )}
        </div>
        {onRetry && (
          <Button
            onClick={onRetry}
            variant="outline"
            size="sm"
            className="ml-3"
          >
            <RefreshCw className="h-3 w-3 mr-1" /> Retry
          </Button>
        )}
      </div>
    </div>
  );
};

export default ErrorMessage;