/**
 * API Client with interceptors for authentication and error handling
 * 
 * This client automatically adds authentication headers to all requests
 * and handles common error patterns.
 */

import axios from 'axios';
import { toast } from 'react-toastify';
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
    return response;
  },
  (error) => {
    // Handle 401 Unauthorized errors (token expired or invalid)
    if (error.response?.status === 401) {
      // Logout user and redirect to login
      useAuthStore.getState().logout();
      toast.error('Your session has expired. Please log in again.');
      
      // Optionally redirect to login
      window.location.href = '/login';
    }
    
    // Handle 403 Forbidden errors (insufficient permissions)
    else if (error.response?.status === 403) {
      toast.error('You do not have permission to perform this action');
    }
    
    // Handle 404 Not Found
    else if (error.response?.status === 404) {
      toast.error('The requested resource was not found');
    }
    
    // Handle 500 server errors
    else if (error.response?.status >= 500) {
      toast.error('A server error occurred. Please try again later');
    }
    
    // Handle network errors
    else if (error.message === 'Network Error') {
      toast.error('Unable to connect to the server. Check your internet connection.');
    }
    
    return Promise.reject(error);
  }
);

export default apiClient;