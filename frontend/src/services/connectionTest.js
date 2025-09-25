/**
 * Backend Connectivity Test
 * 
 * This file tests the connection between the frontend and backend
 */
import apiClient from './apiClient';

/**
 * Test the connection to the backend server
 * @returns {Promise<Object>} The health check response
 */
export const testBackendConnection = async () => {
  try {
    console.log('Testing connection to backend API...');
    console.log(`API Base URL: ${apiClient.defaults.baseURL}`);
    
    const response = await apiClient.get('/health');
    
    console.log('✅ Backend connection successful!', response.data);
    return {
      success: true,
      data: response.data
    };
  } catch (error) {
    console.error('❌ Backend connection failed:', error.message);
    return {
      success: false,
      error: error.message,
      details: error.response?.data || error
    };
  }
};

// Run test on import
testBackendConnection()
  .then(result => {
    if (result.success) {
      console.log('✅ Backend API is reachable and healthy');
    } else {
      console.error('❌ Backend API is not reachable:', result.error);
    }
  })
  .catch(err => {
    console.error('Error running connection test:', err);
  });

export default testBackendConnection;