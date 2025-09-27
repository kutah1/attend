/**
 * API Client with interceptors for authentication and error handling
 * 
 * This client automatically adds authentication headers to all requests
 * and handles common error patterns.
 */

import axios from 'axios';
import { toast } from 'sonner';
import { useAuthStore } from '../store/authStore';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

/**
 * Create a configured axios instance for API requests
 */
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 seconds timeout
});

/**
 * Request interceptor to add auth token to requests
 */
apiClient.interceptors.request.use(
  (config) => {
    // Get token from local storage
    const token = localStorage.getItem('auth_token');
    
    // If token exists, add to headers
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * Response interceptor to handle auth errors and other common patterns
 */
apiClient.interceptors.response.use(
  (response) => {
    // Success handler logic
    // Uncomment this block to enable automatic success toasts for mutation operations
    /*
    if (response.config.method !== 'get') {
      const operation = response.config.method === 'post' ? 'created' : 
                        response.config.method === 'put' ? 'updated' :
                        response.config.method === 'delete' ? 'deleted' : 'processed';
      
      // Extract the resource type from URL
      const urlParts = response.config.url.split('/');
      const resourceType = urlParts[urlParts.length - 1] || urlParts[urlParts.length - 2];
      
      // Only show success messages for mutation operations (not GETs)
      if (response.status >= 200 && response.status < 300 && 
          !response.config.suppressSuccessToast) {
        
        const successMessage = response.data?.message || `Successfully ${operation} ${resourceType}`;
        toast.success(successMessage);
      }
    }
    */
    
    return response;
  },
  (error) => {
    const errorMessage = error.response?.data?.error || 
                        error.response?.data?.message ||
                        'An unexpected error occurred';
    
    // Handle 401 Unauthorized errors (token expired or invalid)
    if (error.response?.status === 401) {
      // Only log out if it's not a login attempt
      if (!error.config.url.includes('/auth/login')) {
        // Logout user and redirect to login
        useAuthStore.getState().logout();
        toast.error('Your session has expired. Please log in again.');
        
        // Optionally redirect to login
        window.location.href = '/login';
      } else {
        // Don't show toast for login failures - these are handled in the login component
      }
    }
    
    // Handle 403 Forbidden errors (insufficient permissions)
    else if (error.response?.status === 403) {
      toast.error('You do not have permission to perform this action');
    }
    
    // Handle 404 Not Found
    else if (error.response?.status === 404) {
      toast.error('The requested resource was not found');
    }
    
    // Handle 409 Conflict (often used for duplicates)
    else if (error.response?.status === 409) {
      // For specific fields, we'll let the form component handle this
      // Only toast if not suppressed
      if (!error.config.suppressErrorToast) {
        toast.error(errorMessage);
      }
    }
    
    // Handle validation errors (typically 400)
    else if (error.response?.status === 400) {
      // For field-specific validation errors, let the form component handle them
      if (!error.config.suppressErrorToast) {
        toast.error(errorMessage);
      }
    }
    
    // Handle 500 server errors
    else if (error.response?.status >= 500) {
      toast.error(`Server error: ${errorMessage}`);
    }
    
    // Handle network errors
    else if (error.message === 'Network Error') {
      toast.error('Unable to connect to the server. Check your internet connection.');
    }
    
    // Handle all other errors if not suppressed
    else if (!error.config.suppressErrorToast) {
      toast.error(errorMessage);
    }
    
    return Promise.reject(error);
  }
);

export default apiClient;