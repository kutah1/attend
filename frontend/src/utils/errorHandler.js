import { toast } from 'sonner';

// Error types
export const ERROR_TYPES = {
  NETWORK: 'network',
  AUTH: 'auth',
  VALIDATION: 'validation',
  DATABASE: 'database',
  SYNC: 'sync',
  UNKNOWN: 'unknown'
};

// Error messages
const ERROR_MESSAGES = {
  [ERROR_TYPES.NETWORK]: {
    title: 'Network Error',
    message: 'Please check your internet connection and try again.'
  },
  [ERROR_TYPES.AUTH]: {
    title: 'Authentication Error',
    message: 'Please log in again to continue.'
  },
  [ERROR_TYPES.VALIDATION]: {
    title: 'Validation Error',
    message: 'Please check your input and try again.'
  },
  [ERROR_TYPES.DATABASE]: {
    title: 'Database Error',
    message: 'There was an issue with the local database. Please refresh the page.'
  },
  [ERROR_TYPES.SYNC]: {
    title: 'Sync Error',
    message: 'Changes will be synced when connection is restored.'
  },
  [ERROR_TYPES.UNKNOWN]: {
    title: 'Error',
    message: 'An unexpected error occurred. Please try again.'
  }
};

// Error handler class
class ErrorHandler {
  static handle(error, type = ERROR_TYPES.UNKNOWN) {
    console.error(error);

    const errorConfig = ERROR_MESSAGES[type];

    // Show toast notification
    toast.error(error.message || errorConfig.message, {
      description: error.details || errorConfig.description,
      duration: 5000
    });

    // If it's an auth error, redirect to login
    if (type === ERROR_TYPES.AUTH) {
      // Clear local storage/session
      localStorage.removeItem('token');
      sessionStorage.clear();
      
      // Redirect to login
      window.location.href = '/login';
    }

    // Return standardized error object
    return {
      type,
      message: error.message || errorConfig.message,
      details: error.details,
      timestamp: new Date().toISOString()
    };
  }

  // Network error handler
  static handleNetworkError(error) {
    return ErrorHandler.handle(error, ERROR_TYPES.NETWORK);
  }

  // Auth error handler  
  static handleAuthError(error) {
    return ErrorHandler.handle(error, ERROR_TYPES.AUTH);
  }

  // Validation error handler
  static handleValidationError(error) {
    return ErrorHandler.handle(error, ERROR_TYPES.VALIDATION);
  }

  // Database error handler
  static handleDatabaseError(error) {
    return ErrorHandler.handle(error, ERROR_TYPES.DATABASE);
  }

  // Sync error handler
  static handleSyncError(error) {
    return ErrorHandler.handle(error, ERROR_TYPES.SYNC);
  }
}

export default ErrorHandler;