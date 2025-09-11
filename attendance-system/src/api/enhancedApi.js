// enhancedApi.js
// Enhanced API that intelligently routes between backend and legacy systems
// Provides automatic fallback and progressive enhancement

import { backendApi } from './backendApi.js';
import * as legacyApi from './api.js';

class EnhancedApiClient {
  constructor() {
    this.backendAvailable = null;
    this.backendApi = backendApi;
    this.legacyApi = legacyApi;
    this.preferBackend = true;
    
    // Check backend availability on initialization
    this.checkBackendAvailability();
  }

  async checkBackendAvailability() {
    try {
      const health = await this.backendApi.healthCheck();
      this.backendAvailable = health.status === 'healthy';
      
      if (this.backendAvailable) {
        console.log('✅ Backend API is available');
      } else {
        console.warn('⚠️ Backend API is unhealthy, using legacy fallback');
      }
    } catch (error) {
      this.backendAvailable = false;
      console.warn('⚠️ Backend API is unavailable, using legacy fallback');
    }
    
    return this.backendAvailable;
  }

  async withFallback(backendMethod, legacyMethod, ...args) {
    const CircuitBreaker = require('./CircuitBreaker');
    
    // Initialize circuit breaker if not exists
    if (!this.circuitBreaker) {
      this.circuitBreaker = new CircuitBreaker({
        failureThreshold: 3,
        resetTimeout: 10000,
        monitorInterval: 5000
      });
    }

    // Get method name for circuit breaker key
    const methodName = backendMethod.name || 'unknown';
    const circuitKey = `backend_${methodName}`;

    if (this.preferBackend && this.backendAvailable !== false) {
      try {
        // Execute with circuit breaker protection
        const result = await this.circuitBreaker.execute(circuitKey, async () => {
          const response = await backendMethod.apply(this.backendApi, args);
          
          // Validate response structure
          if (!response || typeof response !== 'object') {
            throw new Error('Invalid response format from backend');
          }

          return response;
        });
        
        // Process successful response
        if (result && typeof result === 'object') {
          if (result.success !== undefined) {
            // Already in { success, data, error } format
            return result;
          } else if (Array.isArray(result) || result.data !== undefined) {
            // Raw data or data wrapper - normalize it
            return {
              success: true,
              data: result.data || result,
              error: null,
              source: 'backend'
            };
          }
        }
        
        // For other types (string, number, etc)
        return {
          success: true,
          data: result,
          error: null,
          source: 'backend'
        };

      } catch (error) {
        // Enhanced error logging
        console.warn('Backend method failed:', {
          method: methodName,
          error: error.message,
          code: error.code,
          circuitStatus: this.circuitBreaker.getStatus(circuitKey)
        });
        
        // Check for specific error types
        if (error.code === 'CIRCUIT_OPEN') {
          console.log(`Circuit breaker open for ${methodName}, using legacy method`);
        } else if (error.code === 'NETWORK_ERROR') {
          this.backendAvailable = false;
          console.log('Backend marked as unavailable due to network error');
        } else if (error.code === 'VALIDATION_ERROR') {
          // Don't fall back for validation errors
          throw error;
        }
        
        // Store error for monitoring
        this.lastError = {
          timestamp: new Date(),
          method: methodName,
          error: error.message,
          code: error.code
        };
        
        // Fall through to legacy method
      }
    }
    
    // Use legacy method and normalize its response
    try {
      const result = await legacyMethod.apply(this.legacyApi, args);
      
      // Legacy methods might return raw data or { success, data } format
      if (result && typeof result === 'object' && result.success !== undefined) {
        return result;
      }
      
      // Wrap raw legacy data
      return {
        success: true,
        data: result,
        error: null
      };
    } catch (error) {
      return {
        success: false,
        data: null,
        error: error.message
      };
    }
  }

  // --- Authentication Methods ---
  
  async login(email, password) {
    const result = await this.withFallback(
      this.backendApi.login,
      this.legacyApi.authenticateUser,
      email,
      password
    );
    
    // Normalize response format
    if (result.success) {
      return result;
    } else if (result.id) {
      // Legacy format
      return { success: true, user: result };
    }
    
    throw new Error('Login failed');
  }

  async logout() {
    return await this.backendApi.logout();
  }

  // --- Data Methods with Smart Routing ---
  
  async getStudents(filters = {}) {
    return await this.withFallback(
      this.backendApi.getStudents,
      this.legacyApi.getStudents,
      filters
    );
  }

  async getClasses(filters = {}) {
    return await this.withFallback(
      this.backendApi.getClasses,
      this.legacyApi.getClasses,
      filters
    );
  }

  async getSessions() {
    return await this.withFallback(
      this.backendApi.getSessions,
      this.legacyApi.getSessions
    );
  }

  async getAttendance(filters = {}) {
    return await this.withFallback(
      this.backendApi.getAttendance,
      this.legacyApi.getAttendance,
      filters
    );
  }

  async upsertAttendance(records) {
    return await this.withFallback(
      this.backendApi.upsertAttendance,
      this.legacyApi.upsertAttendance,
      records
    );
  }

  async getReportData(params) {
    return await this.withFallback(
      this.backendApi.getReportData,
      this.legacyApi.getReportData,
      params
    );
  }

  // --- Student Management ---
  
  async addStudent(studentData) {
    // Always use legacy for student management (backend is roster-based)
    return await this.legacyApi.addStudent(studentData);
  }

  async updateStudent(studentId, studentData) {
    // Always use legacy for student management
    return await this.legacyApi.updateStudent(studentId, studentData);
  }

  async deleteStudent(studentId) {
    // Always use legacy for student management
    return await this.legacyApi.deleteStudent(studentId);
  }

  // --- User Management (Admin Functions) ---
  
  async getUsers(filters = {}) {
    // Always use legacy for user management (admin should use separate panel)
    return await this.legacyApi.getUsers(filters);
  }

  async getUserById(userId) {
    return await this.legacyApi.getUserById(userId);
  }

  async createUser(userData) {
    return await this.legacyApi.createUser(userData);
  }

  async updateUser(userId, updates) {
    return await this.legacyApi.updateUser(userId, updates);
  }

  async assignTeacherToClass(teacherId, classId) {
    return await this.legacyApi.assignTeacherToClass(teacherId, classId);
  }

  async getTeacherClasses(teacherId) {
    return await this.legacyApi.getTeacherClasses(teacherId);
  }

  async deactivateUser(userId) {
    return await this.legacyApi.deactivateUser(userId);
  }

  async reactivateUser(userId) {
    return await this.legacyApi.reactivateUser(userId);
  }

  async resetUserPassword(userId, newPassword) {
    return await this.legacyApi.resetUserPassword(userId, newPassword);
  }

  async unassignTeacherFromClass(teacherId, classId) {
    return await this.legacyApi.unassignTeacherFromClass(teacherId, classId);
  }

  async updateTeacherClasses(teacherId, classIds) {
    return await this.legacyApi.updateTeacherClasses(teacherId, classIds);
  }

  async getBulkUserStats() {
    return await this.legacyApi.getBulkUserStats();
  }

  // --- Sync and Health ---
  
  async syncAllData() {
    return await this.withFallback(
      this.backendApi.syncAllData,
      this.legacyApi.syncAllData
    );
  }

  async getStats() {
    if (this.backendAvailable) {
      try {
        return await this.backendApi.getStats();
      } catch (error) {
        console.warn('Backend stats failed, using legacy');
      }
    }
    
    // Generate stats from legacy data
    const [students, classes, attendance] = await Promise.all([
      this.legacyApi.getStudents(),
      this.legacyApi.getClasses(),
      this.legacyApi.getAttendance()
    ]);
    
    return {
      students: students.length,
      classes: classes.length,
      attendance_records: attendance.length,
      active_students: students.filter(s => s.status === 'active').length,
      last_attendance: attendance.length > 0 ? attendance[0].date : null
    };
  }

  async healthCheck() {
    return await this.backendApi.healthCheck();
  }

  // --- Utility Methods ---
  
  isBackendAvailable() {
    return this.backendAvailable === true;
  }

  async initialize(options = {}) {
    // Initialize backend availability check
    await this.checkBackendAvailability();
    
    // Initialize legacy API if needed
    if (this.legacyApi.initializeAPI) {
      await this.legacyApi.initializeAPI(options);
    }
    
    return {
      backendAvailable: this.backendAvailable,
      legacyInitialized: true
    };
  }

  // Re-check backend periodically
  startHealthChecking(intervalMs = 30000) {
    setInterval(() => {
      this.checkBackendAvailability();
    }, intervalMs);
  }
}

// Create and export singleton instance
export const enhancedApi = new EnhancedApiClient();

// Export individual methods for compatibility
export const {
  login,
  logout,
  getStudents,
  getClasses,
  getSessions,
  getAttendance,
  upsertAttendance,
  getReportData,
  addStudent,
  updateStudent,
  deleteStudent,
  getUsers,
  getUserById,
  createUser,
  updateUser,
  assignTeacherToClass,
  getTeacherClasses,
  deactivateUser,
  reactivateUser,
  resetUserPassword,
  unassignTeacherFromClass,
  updateTeacherClasses,
  getBulkUserStats,
  syncAllData,
  getStats,
  healthCheck,
  initialize
} = enhancedApi;

export default enhancedApi;