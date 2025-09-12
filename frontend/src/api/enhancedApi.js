import backendApi from './backendApi';
import debug from 'debug';

const log = debug('attendance:enhanced-api');

/**
 * A higher-level, stateless API client that wraps the base backendApi.
 * It handles versioning and simplifies data interaction for UI components.
 * It is designed to be used by the `useApi` hook.
 */
class EnhancedApiClient {
  /**
   * Handles the response from the backend, extracting data or conflict information.
   * @param {Promise<import('axios').AxiosResponse>} request - The Axios request promise.
   * @returns {Promise<{data: any, conflict: any}>}
   */
  async _handleResponse(request) {
    try {
      const response = await request;
      return { data: response.data, conflict: null };
    } catch (error) {
      if (error.response && error.response.status === 409) {
        log('Conflict detected: %o', error.response.data);
        return { data: null, conflict: error.response.data };
      }
      // For other errors, re-throw to be caught by the caller (useApi hook)
      throw error;
    }
  }

  // --- Generic CRUD Methods ---

  find(entityType, id) {
    log('Finding %s with id %s', entityType, id);
    return this._handleResponse(backendApi.get(`/${entityType}/${id}`));
  }

  findAll(entityType, params = {}) {
    log('Finding all %s with params %o', entityType, params);
    return this._handleResponse(backendApi.get(`/${entityType}`, { params }));
  }

  create(entityType, data) {
    log('Creating %s with data %o', entityType, data);
    return this._handleResponse(backendApi.post(`/${entityType}`, data));
  }

  update(entityType, id, data, version) {
    log('Updating %s %s with data %o and version %s', entityType, id, data, version);
    const headers = { 'If-Match': version };
    return this._handleResponse(backendApi.put(`/${entityType}/${id}`, data, { headers }));
  }

  remove(entityType, id, version) {
    log('Removing %s %s with version %s', entityType, id, version);
    const headers = { 'If-Match': version };
    return this._handleResponse(backendApi.delete(`/${entityType}/${id}`, { headers }));
  }

  // --- Specific Methods ---

  async login(email, password) {
    log('Attempting login for %s', email);
    const response = await backendApi.post('/auth/login', { email, password });
    // The response data should contain the user and token
    return response.data;
  }

  async logout() {
    log('Logging out');
    // No backend call needed for logout, just clear local state.
    // The AuthContext will handle clearing localStorage.
    return Promise.resolve();
  }

  constructor() {
    this._healthCheckInterval = null;
    this._onBackendStatusChange = null;
  }

  async healthCheck() {
    log('Performing health check');
    try {
      const response = await backendApi.get('/health');
      if (this._onBackendStatusChange) {
        this._onBackendStatusChange(true);
      }
      return response.data;
    } catch (error) {
      if (this._onBackendStatusChange) {
        this._onBackendStatusChange(false);
      }
      return { status: 'unhealthy', message: error.message };
    }
  }

  onBackendStatusChange(callback) {
    this._onBackendStatusChange = callback;
  }

  startHealthChecking(interval = 30000) {
    if (this._healthCheckInterval) {
      return; // Already running
    }
    this.healthCheck(); // Initial check
    this._healthCheckInterval = setInterval(() => {
      this.healthCheck();
    }, interval);
  }

  stopHealthChecking() {
    if (this._healthCheckInterval) {
      clearInterval(this._healthCheckInterval);
      this._healthCheckInterval = null;
    }
  }

  getStats() {
    log('Fetching stats');
    return this._handleResponse(backendApi.get('/system/stats'));
  }
}

// Create and export a singleton instance.
export const enhancedApi = new EnhancedApiClient();
export default enhancedApi;
