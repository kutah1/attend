/**
 * Authentication Service
 * 
 * Handles user authentication with the backend API.
 * Replaces the mock authentication in the previous implementation.
 */

import apiClient from './apiClient';

/**
 * Authentication service for API interactions
 */
const authService = {
  /**
   * Authenticates a user with the backend API
   * @param {Object} credentials - User credentials
   * @param {string} credentials.email - User's email (used as username/teacher_code)
   * @param {string} credentials.password - User's password
   * @returns {Promise<Object>} - User data with token
   */
  login: async (credentials) => {
    // Pass teacher_code directly
    const loginData = {
      username: credentials.username, // Use teacher_code directly
      password: credentials.password
    };
    const response = await apiClient.post('/auth/login', loginData);
    
    // Store the token in localStorage for subsequent requests
    if (response.data.token) {
      localStorage.setItem('auth_token', response.data.token);
    }
    
    return response.data;
  },

  /**
   * Log out the current user by removing token
   */
  logout: () => {
    localStorage.removeItem('auth_token');
  },

  /**
   * Register a new teacher
   * @param {Object} userData - Teacher data
   * @returns {Promise<Object>} - Registered teacher data
   */
  registerTeacher: async (userData) => {
    const response = await apiClient.post('/teachers', userData);
    return response.data;
  },

  /**
   * Sends a password reset request for the given email
   * @param {string} email - User's email address
   * @returns {Promise<Object>} - Response from the backend
   */
  forgotPassword: async (email) => {
    const response = await apiClient.post('/auth/forgot-password', { email });
    return response.data;
  },

  /**
   * Resets the user's password using a reset token
   * @param {string} token - Password reset token
   * @param {string} newPassword - New password
   * @returns {Promise<Object>} - Response from the backend
   */
  resetPassword: async (token, newPassword) => {
    const response = await apiClient.post('/auth/reset-password', { token, newPassword });
    return response.data;
  },

  /**
   * Get the current authentication token
   * @returns {string|null} - Auth token or null if not authenticated
   */
  getToken: () => {
    return localStorage.getItem('auth_token');
  },

  /**
   * Check if user is authenticated
   * @returns {boolean} - True if user has a token
   */
  isAuthenticated: () => {
    return !!localStorage.getItem('auth_token');
  }
};

export default authService;