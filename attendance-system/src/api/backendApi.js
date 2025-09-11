// backendApi.js
// API client for connecting frontend to the new Node.js backend
// This replaces the old mock API with real backend integration

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';

class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = 'ApiError';
  }
}

class BackendApiClient {
  constructor() {
    this.baseURL = API_BASE_URL;
    this.token = null;
    this.schoolId = null;
    
    // Load stored auth from localStorage
    this.loadStoredAuth();
  }

  loadStoredAuth() {
    try {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        const user = JSON.parse(storedUser);
        this.token = user.token;
        this.schoolId = user.schoolId;
      }
    } catch (error) {
      console.warn('Failed to load stored auth:', error);
    }
  }

  setAuth(token, schoolId) {
    this.token = token;
    this.schoolId = schoolId;
  }

  clearAuth() {
    this.token = null;
    this.schoolId = null;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    // Add authorization header if token exists
    if (this.token) {
      config.headers.Authorization = `Bearer ${this.token}`;
    }

    // Add school ID to headers for multi-tenant support
    if (this.schoolId) {
      config.headers['X-School-ID'] = this.schoolId;
    }

    try {
      const response = await fetch(url, config);
      
      // Handle non-JSON responses (like health checks)
      const contentType = response.headers.get('content-type');
      let data;
      
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      if (!response.ok) {
        const errorMessage = data?.error || data?.message || `HTTP ${response.status}`;
        const errorCode = data?.code || 'UNKNOWN_ERROR';
        throw new ApiError(errorMessage, response.status, errorCode);
      }

      return data;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      
      // Network or other errors
      throw new ApiError(
        `Network error: ${error.message}`,
        0,
        'NETWORK_ERROR'
      );
    }
  }

  // --- Authentication Methods ---
  
  async login(email, password) {
    try {
      // For now, use the old auth method until backend login is ready
      // TODO: Replace with backend auth endpoint
      const response = await this.request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      
      if (response.success) {
        this.setAuth(response.token, response.user.schoolId);
        return response;
      }
      
      throw new ApiError(response.error || 'Login failed', 401, 'AUTH_FAILED');
    } catch (error) {
      // Fallback to local auth for now
      console.warn('Backend auth not available, using fallback');
      
      // Import the old auth method as fallback
      const { authenticateUser } = await import('./api.js');
      const user = await authenticateUser(email, password);
      
      // Mock token for compatibility
      const mockToken = btoa(JSON.stringify({ userId: user.id, email: user.email }));
      this.setAuth(mockToken, user.schoolId || 'default');
      
      return { success: true, user, token: mockToken };
    }
  }

  async logout() {
    this.clearAuth();
    localStorage.removeItem('user');
    return { success: true };
  }

  // --- Health Check ---
  
  async healthCheck() {
    try {
      return await this.request('/health');
    } catch (error) {
      return { status: 'unhealthy', error: error.message };
    }
  }

  // --- School Data Methods ---
  
  async getStats() {
    return await this.request('/school/stats');
  }

  async getClasses() {
    return await this.request('/school/classes');
  }

  async getStudentsByClass(classToken) {
    return await this.request(`/school/students/by-class/${classToken}`);
  }

  async getRecentAttendance(limit = 50) {
    return await this.request(`/school/attendance/recent?limit=${limit}`);
  }

  // --- Attendance Methods ---
  
  async markAttendance(records) {
    return await this.request('/school/attendance', {
      method: 'POST',
      body: JSON.stringify({ records }),
    });
  }

  async getAttendance(filters = {}) {
    const params = new URLSearchParams();
    
    if (filters.classToken) params.append('classToken', filters.classToken);
    if (filters.date) params.append('date', filters.date);
    if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.append('dateTo', filters.dateTo);
    if (filters.session) params.append('session', filters.session);
    if (filters.limit) params.append('limit', filters.limit);
    
    const queryString = params.toString();
    const endpoint = queryString ? `/school/attendance?${queryString}` : '/school/attendance';
    
    return await this.request(endpoint);
  }

  // --- Sync Methods ---
  
  async syncData(options = {}) {
    return await this.request('/school/sync', {
      method: 'POST',
      body: JSON.stringify(options),
    });
  }

  async getSyncStatus() {
    return await this.request('/school/sync/status');
  }

  // --- Legacy Methods for Compatibility ---
  // These maintain compatibility with the old API while transitioning
  
  async getStudents(filters = {}) {
    try {
      if (filters.classId) {
        // Convert classId to classToken if needed
        const classToken = filters.classId; // Assuming same for now
        const response = await this.getStudentsByClass(classToken);
        return response.students || [];
      }
      
      // Get all students through stats or class iteration
      const stats = await this.getStats();
      return stats.students || [];
    } catch (error) {
      console.warn('Backend students not available, using fallback');
      const { getStudents } = await import('./api.js');
      return await getStudents(filters);
    }
  }

  async getSessions() {
    try {
      // Sessions are typically predefined in the backend
      return [
        { id: 'morning', name: 'Morning Session', startTime: '08:00', endTime: '12:00', isActive: true },
        { id: 'afternoon', name: 'Afternoon Session', startTime: '13:00', endTime: '17:00', isActive: true }
      ];
    } catch (error) {
      console.warn('Backend sessions not available, using fallback');
      const { getSessions } = await import('./api.js');
      return await getSessions();
    }
  }

  async addStudent(studentData) {
    try {
      // Backend doesn't support direct student addition (roster-based)
      throw new ApiError('Student addition not supported. Use roster import.', 400, 'NOT_SUPPORTED');
    } catch (error) {
      console.warn('Backend student addition not available, using fallback');
      const { addStudent } = await import('./api.js');
      return await addStudent(studentData);
    }
  }

  async updateStudent(studentId, studentData) {
    try {
      // Backend doesn't support direct student updates
      throw new ApiError('Student updates not supported. Use roster import.', 400, 'NOT_SUPPORTED');
    } catch (error) {
      console.warn('Backend student update not available, using fallback');
      const { updateStudent } = await import('./api.js');
      return await updateStudent(studentId, studentData);
    }
  }

  async deleteStudent(studentId) {
    try {
      // Backend doesn't support direct student deletion
      throw new ApiError('Student deletion not supported. Use roster import.', 400, 'NOT_SUPPORTED');
    } catch (error) {
      console.warn('Backend student deletion not available, using fallback');
      const { deleteStudent } = await import('./api.js');
      return await deleteStudent(studentId);
    }
  }

  async upsertAttendance(records) {
    return await this.markAttendance(records);
  }

  async getReportData({ classId, dateFrom, dateTo }) {
    return await this.getAttendance({
      classToken: classId, // Assuming classId maps to classToken
      dateFrom,
      dateTo
    });
  }

  // --- User Management (Legacy Support) ---
  
  async getUsers(filters = {}) {
    console.warn('User management should be done through admin panel');
    const { getUsers } = await import('./api.js');
    return await getUsers(filters);
  }

  async getUserById(userId) {
    console.warn('User management should be done through admin panel');
    const { getUserById } = await import('./api.js');
    return await getUserById(userId);
  }

  async createUser(userData) {
    console.warn('User management should be done through admin panel');
    const { createUser } = await import('./api.js');
    return await createUser(userData);
  }

  async updateUser(userId, updates) {
    console.warn('User management should be done through admin panel');
    const { updateUser } = await import('./api.js');
    return await updateUser(userId, updates);
  }

  async assignTeacherToClass(teacherId, classId) {
    console.warn('Teacher assignments should be done through admin panel');
    const { assignTeacherToClass } = await import('./api.js');
    return await assignTeacherToClass(teacherId, classId);
  }

  async getTeacherClasses(teacherId) {
    console.warn('Teacher classes should be retrieved through admin panel');
    const { getTeacherClasses } = await import('./api.js');
    return await getTeacherClasses(teacherId);
  }

  async deactivateUser(userId) {
    console.warn('User management should be done through admin panel');
    const { deactivateUser } = await import('./api.js');
    return await deactivateUser(userId);
  }

  async reactivateUser(userId) {
    console.warn('User management should be done through admin panel');
    const { reactivateUser } = await import('./api.js');
    return await reactivateUser(userId);
  }

  async resetUserPassword(userId, newPassword) {
    console.warn('Password management should be done through admin panel');
    const { resetUserPassword } = await import('./api.js');
    return await resetUserPassword(userId, newPassword);
  }

  async unassignTeacherFromClass(teacherId, classId) {
    console.warn('Teacher assignments should be done through admin panel');
    const { unassignTeacherFromClass } = await import('./api.js');
    return await unassignTeacherFromClass(teacherId, classId);
  }

  async updateTeacherClasses(teacherId, classIds) {
    console.warn('Teacher assignments should be done through admin panel');
    const { updateTeacherClasses } = await import('./api.js');
    return await updateTeacherClasses(teacherId, classIds);
  }

  async getBulkUserStats() {
    console.warn('User stats should be retrieved through admin panel');
    const { getBulkUserStats } = await import('./api.js');
    return await getBulkUserStats();
  }

  async syncAllData() {
    return await this.syncData();
  }
}

// Create and export singleton instance
export const backendApi = new BackendApiClient();

// Export individual methods for compatibility
export const {
  login,
  logout,
  healthCheck,
  getStats,
  getClasses,
  getStudentsByClass,
  getRecentAttendance,
  markAttendance,
  getAttendance,
  syncData,
  getSyncStatus,
  getStudents,
  getSessions,
  addStudent,
  updateStudent,
  deleteStudent,
  upsertAttendance,
  getReportData,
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
  syncAllData
} = backendApi;

export default backendApi;
