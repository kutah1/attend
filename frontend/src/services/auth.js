/**
 * Authentication Service
 * 
 * Handles user authentication with the backend API.
 * Replaces the mock authentication in the previous implementation.
 */

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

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
    try {
      // Convert email to username (teacher_code) for backend compatibility
      const loginData = {
        username: credentials.email, // Use email as teacher_code
        password: credentials.password
      };
      const response = await axios.post(`${API_BASE_URL}/auth/login`, loginData);
      
      // Store the token in localStorage for subsequent requests
      if (response.data.token) {
        localStorage.setItem('auth_token', response.data.token);
      }
      
      return response.data;
    } catch (error) {
      console.error('Login error:', error.response?.data || error.message);
      throw error.response?.data || { message: 'Authentication failed' };
    }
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
    try {
      const response = await axios.post(`${API_BASE_URL}/teachers`, userData);
      return response.data;
    } catch (error) {
      console.error('Registration error:', error.response?.data || error.message);
      throw error.response?.data || { message: 'Registration failed' };
    }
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