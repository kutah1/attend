import axios from 'axios';
import debug from 'debug';

const log = debug('attendance:api-client');

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';

const backendApi = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add a request interceptor to inject the auth token and school ID
backendApi.interceptors.request.use(
  (config) => {
    try {
      const userString = localStorage.getItem('user');
      if (userString) {
        const user = JSON.parse(userString);
        if (user?.token) {
          config.headers.Authorization = `Bearer ${user.token}`;
        }
        if (user?.schoolId) {
          config.headers['X-School-ID'] = user.schoolId;
        }
      }
    } catch (error) {
      log('Failed to parse user from localStorage: %o', error);
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add a response interceptor for centralized error handling
backendApi.interceptors.response.use(
  (response) => response, // Simply return successful responses
  (error) => {
    if (error.response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
      log('API Error Response: %o', {
        data: error.response.data,
        status: error.response.status,
        headers: error.response.headers,
      });
    } else if (error.request) {
      // The request was made but no response was received
      log('API No Response: %o', error.request);
      error.response = { data: { message: 'No response from server. Is the backend running?' } };
    } else {
      // Something happened in setting up the request that triggered an Error
      log('API Request Setup Error: %o', error.message);
    }
    return Promise.reject(error);
  }
);

export default backendApi;
