// api.js
// This is the main API interface for the attendance application
// It follows a local-first approach with PII protection and encryption

// Import data utilities
import { 
  initLocalApi, 
  getStudentsLocal, 
  getClassesLocal, 
  getSessionsLocal,
  addStudentLocal,
  updateStudentLocal,
  deleteStudentLocal,
  getAttendanceLocal,
  upsertAttendanceLocal,
  getReportDataLocal,
  getStudentsByClassLocal
} from './localApi';

// Import for secure data synchronization
import {
  performFullSync,
  syncStudentsCore,
  syncAttendanceRecords,
  fetchAttendanceFromCloud
} from './sync';

// Import original data for initial setup
import { 
  students as originalStudents,
  users,
  classes as originalClasses,
  studentClasses,
  sessions as originalSessions,
  attendanceRecords as originalAttendanceRecords,
  simulateDelay
} from './originalData';

// Import PII utilities
import { initSchoolKey, hasSchoolKey } from '../lib/localPIIStore';

// Track initialization status
let isInitialized = false;

/**
 * Initialize the API with encryption and migrate data if needed
 * @param {object} options - Initialization options
 * @param {string} [options.schoolId] - School identifier for multi-tenant systems
 * @param {string} [options.passphrase] - Passphrase for encryption
 * @param {boolean} [options.migrateFromInMemory] - Whether to migrate from original data
 * @returns {Promise<boolean>} Success status
 */
export const initializeAPI = async (options = {}) => {
  try {
    // Set up encryption
    if (!hasSchoolKey()) {
      const schoolId = options.schoolId || 'default-school';
      const passphrase = options.passphrase || 'default-secure-passphrase';
      
      // Initialize encryption key for PII data
      await initSchoolKey(passphrase);
    }
    
    // Initialize local API storage
    await initLocalApi();
    
    // Check if we need to migrate original data
    if (options.migrateFromInMemory) {
      await migrateOriginalData();
    }
    
    isInitialized = true;
    return true;
  } catch (error) {
    console.error('Failed to initialize API:', error);
    return false;
  }
};

/**
 * Migrate data from original arrays to encrypted local storage
 * @returns {Promise<object>} Migration statistics
 */
async function migrateOriginalData() {
  try {
    // First, convert students to expected format
    const studentsWithClasses = originalStudents.map(student => {
      const classIds = studentClasses
        .filter(sc => sc.studentId === student.id)
        .map(sc => sc.classId);
      
      // Split name into first/last (for PII storage pattern)
      const nameParts = student.name.split(' ');
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(' ');
      
      return {
        student_id: student.id,
        student_code: student.studentId,
        first_name: firstName,
        last_name: lastName,
        grade: student.grade,
        gender: student.gender,
        class_ids: classIds
      };
    });
    
    // Store students in encrypted local storage
    await Promise.all([
      import('../lib/localPIIStore').then(({ savePII }) => 
        savePII('students_pii', studentsWithClasses)
      ),
      
      // Store attendance records
      import('../lib/localPIIStore').then(({ savePII }) => {
        const formattedRecords = originalAttendanceRecords.map(record => ({
          id: record.id,
          student_id: record.studentId,
          class_id: record.classId,
          date: record.date,
          session: record.session,
          status: record.status,
          notes: record.notes || '',
          timestamp: record.timestamp
        }));
        
        return savePII('attendance_local', formattedRecords);
      })
    ]);
    
    // Sync core data to cloud if configured
    const syncResult = await performFullSync();
    
    return { 
      success: true,
      studentsMigrated: studentsWithClasses.length,
      attendanceRecordsMigrated: originalAttendanceRecords.length,
      cloudSync: syncResult
    };
  } catch (error) {
    console.error('Error during data migration:', error);
    return { success: false, error: error.message };
  }
}

// --- Main API Functions ---
// These functions wrap the local API implementations with delay simulation

/**
 * Check if the API is initialized
 * @returns {boolean} Initialization status
 */
const checkInitialization = () => {
  if (!isInitialized) {
    console.warn('API not initialized. Call initializeAPI first.');
  }
  return isInitialized;
};

/**
 * Get all students with class details
 * @param {object} filters - Optional filters
 * @returns {Promise<Array>} List of students with class details
 */
export const getStudents = async (filters = {}) => {
  await simulateDelay();
  checkInitialization();
  
  if (filters.classId) {
    return getStudentsByClassLocal(filters.classId);
  } else {
    return getStudentsLocal();
  }
};

/**
 * Get all available classes
 * @param {object} filters - Optional filters
 * @returns {Promise<Array>} List of classes
 */
export const getClasses = async (filters = {}) => {
  await simulateDelay();
  checkInitialization();
  
  const classes = await getClassesLocal();
  
  if (filters.teacherId) {
    return classes.filter(c => c.teacherId === filters.teacherId);
  }
  
  return classes;
};

/**
 * Get active sessions
 * @returns {Promise<Array>} List of active sessions
 */
export const getSessions = async () => {
  await simulateDelay();
  checkInitialization();
  return getSessionsLocal();
};

/**
 * Add a new student with PII protection
 * @param {object} studentData - Student data to add
 * @returns {Promise<object>} Added student
 */
export const addStudent = async (studentData) => {
  await simulateDelay();
  checkInitialization();
  
  const { student } = await addStudentLocal(studentData);
  return student;
};

/**
 * Update a student with PII protection
 * @param {string} studentId - Student ID to update
 * @param {object} studentData - Student data updates
 * @returns {Promise<object>} Updated student
 */
export const updateStudent = async (studentId, studentData) => {
  await simulateDelay();
  checkInitialization();
  
  const { student } = await updateStudentLocal(studentId, studentData);
  return student;
};

/**
 * Delete a student and related data
 * @param {string} studentId - Student ID to delete
 * @returns {Promise<{success: boolean}>} Operation status
 */
export const deleteStudent = async (studentId) => {
  await simulateDelay();
  checkInitialization();
  return deleteStudentLocal(studentId);
};

/**
 * Get attendance records with filters
 * @param {object} filters - Optional filters
 * @returns {Promise<Array>} Filtered attendance records
 */
export const getAttendance = async (filters = {}) => {
  await simulateDelay();
  checkInitialization();
  return getAttendanceLocal(filters);
};

/**
 * Create or update attendance records with PII protection
 * @param {Array} recordsToUpsert - Records to add or update
 * @returns {Promise<{success: boolean}>} Operation status
 */
export const upsertAttendance = async (recordsToUpsert) => {
  await simulateDelay();
  checkInitialization();
  
  // Transform records to match expected format
  const formattedRecords = recordsToUpsert.map(record => ({
    student_id: record.studentId,
    class_id: record.classId,
    date: record.date,
    session: record.session,
    status: record.status,
    notes: record.notes || '',
    marked_by: record.markedBy || null
  }));
  
  return upsertAttendanceLocal(formattedRecords);
};

/**
 * Get attendance report data for analysis
 * @param {object} params - Report parameters
 * @returns {Promise<object>} Report data
 */
export const getReportData = async ({ classId, dateFrom, dateTo }) => {
  await simulateDelay();
  checkInitialization();
  
  return getReportDataLocal({
    classId,
    dateFrom,
    dateTo
  });
};

// --- User Management Functions ---
// These functions use the original user management approach
// PII protection is not needed here as these are staff accounts
// They already follow a different data model than student records

/**
 * Authenticate a user
 * @param {string} email - User email
 * @param {string} password - User password
 * @returns {Promise<object>} User data without password
 */
export const authenticateUser = async (email, password) => {
    await simulateDelay();
    const user = users.find(u => u.email === email && u.password === password && u.isActive);
    if (!user) {
        throw new Error('Invalid credentials');
    }
    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
};

/**
 * Get users with optional filtering
 * @param {object} filters - Optional filters
 * @returns {Promise<Array>} Filtered user list
 */
export const getUsers = async (filters = {}) => {
    await simulateDelay();
    let filteredUsers = filters.includeInactive ? [...users] : users.filter(u => u.isActive);
    
    if (filters.role) {
        filteredUsers = filteredUsers.filter(u => u.role === filters.role);
    }
    if (filters.department) {
        filteredUsers = filteredUsers.filter(u => u.department === filters.department);
    }
    
    // Remove passwords from response
    return filteredUsers.map(({ password, ...user }) => user);
};

/**
 * Get user by ID
 * @param {string} userId - User ID
 * @returns {Promise<object>} User data without password
 */
export const getUserById = async (userId) => {
    await simulateDelay();
    const user = users.find(u => u.id === userId && u.isActive);
    if (!user) {
        throw new Error('User not found');
    }
    const { password, ...userWithoutPassword } = user;
    return userWithoutPassword;
};

/**
 * Create a new user
 * @param {object} userData - User data
 * @returns {Promise<object>} Created user without password
 */
export const createUser = async (userData) => {
    await simulateDelay();
    
    // Check if email already exists
    if (users.find(u => u.email === userData.email)) {
        throw new Error('Email already exists');
    }
    
    const newUser = {
        id: (Math.max(...users.map(u => parseInt(u.id))) + 1).toString(),
        ...userData,
        isActive: true,
        createdAt: new Date().toISOString(),
        permissions: userData.role === 'headteacher' 
            ? ['view_all_classes', 'manage_teachers', 'view_reports', 'manage_students']
            : ['view_assigned_classes', 'mark_attendance', 'view_class_reports'],
        assignedClasses: userData.role === 'teacher' ? [] : undefined
    };
    
    users.push(newUser);
    const { password, ...userWithoutPassword } = newUser;
    return userWithoutPassword;
};

/**
 * Update a user
 * @param {string} userId - User ID
 * @param {object} updates - User data updates
 * @returns {Promise<object>} Updated user without password
 */
export const updateUser = async (userId, updates) => {
    await simulateDelay();
    
    const userIndex = users.findIndex(u => u.id === userId);
    if (userIndex === -1) {
        throw new Error('User not found');
    }
    
    // Check if email already exists (if updating email)
    if (updates.email && users.find(u => u.email === updates.email && u.id !== userId)) {
        throw new Error('Email already exists');
    }
    
    users[userIndex] = { ...users[userIndex], ...updates };
    const { password, ...userWithoutPassword } = users[userIndex];
    return userWithoutPassword;
};

/**
 * Assign a teacher to a class
 * @param {string} teacherId - Teacher ID
 * @param {string} classId - Class ID
 * @returns {Promise<object>} Assignment result
 */
export const assignTeacherToClass = async (teacherId, classId) => {
    await simulateDelay();
    
    // Get references to original data since classes might have been migrated
    const { classes } = await import('./originalData');
    
    const teacher = users.find(u => u.id === teacherId && u.role === 'teacher' && u.isActive);
    if (!teacher) {
        throw new Error('Active teacher not found');
    }
    
    const classToAssign = classes.find(c => c.id === classId);
    if (!classToAssign) {
        throw new Error('Class not found');
    }
    
    // Check if class is already assigned to another teacher
    if (classToAssign.teacherId && classToAssign.teacherId !== teacherId) {
        const currentTeacher = users.find(u => u.id === classToAssign.teacherId);
        throw new Error(`Class "${classToAssign.name}" is already assigned to ${currentTeacher?.name || 'another teacher'}`);
    }
    
    // Check if teacher already assigned to this class
    if (classToAssign.teacherId === teacherId) {
        throw new Error(`Teacher is already assigned to class "${classToAssign.name}"`);
    }
    
    // Update class with teacher
    const classIndex = classes.findIndex(c => c.id === classId);
    classes[classIndex].teacherId = teacherId;
    
    // Update teacher's assigned classes
    const teacherIndex = users.findIndex(u => u.id === teacherId);
    if (!users[teacherIndex].assignedClasses) {
        users[teacherIndex].assignedClasses = [];
    }
    if (!users[teacherIndex].assignedClasses.includes(classId)) {
        users[teacherIndex].assignedClasses.push(classId);
    }
    
    return { 
        success: true, 
        message: `Successfully assigned ${teacher.name} to ${classToAssign.name}`,
        assignment: {
            teacherName: teacher.name,
            className: classToAssign.name,
            grade: classToAssign.grade
        }
    };
};

/**
 * Get classes assigned to a teacher
 * @param {string} teacherId - Teacher ID
 * @returns {Promise<Array>} Assigned classes
 */
export const getTeacherClasses = async (teacherId) => {
    await simulateDelay();
    
    // Get references to original data since classes might have been migrated
    const { classes } = await import('./originalData');
    
    const teacher = users.find(u => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
        throw new Error('Teacher not found');
    }
    
    const assignedClasses = classes.filter(c => c.teacherId === teacherId);
    return assignedClasses;
};

/**
 * Deactivate a user
 * @param {string} userId - User ID
 * @returns {Promise<{success: boolean}>} Operation status
 */
export const deactivateUser = async (userId) => {
    await simulateDelay();
    
    // Get references to original data since classes might have been migrated
    const { classes } = await import('./originalData');
    
    const userIndex = users.findIndex(u => u.id === userId);
    if (userIndex === -1) {
        throw new Error('User not found');
    }
    
    // Don't allow deactivating the last headteacher
    const headteachers = users.filter(u => u.role === 'headteacher' && u.isActive);
    if (users[userIndex].role === 'headteacher' && headteachers.length === 1) {
        throw new Error('Cannot deactivate the last headteacher');
    }
    
    users[userIndex].isActive = false;
    users[userIndex].deactivatedAt = new Date().toISOString();
    
    // If it's a teacher, unassign all classes
    if (users[userIndex].role === 'teacher') {
        classes.forEach(cls => {
            if (cls.teacherId === userId) {
                cls.teacherId = null;
            }
        });
        users[userIndex].assignedClasses = [];
    }
    
    return { success: true };
};

/**
 * Reactivate a deactivated user
 * @param {string} userId - User ID
 * @returns {Promise<{success: boolean}>} Operation status
 */
export const reactivateUser = async (userId) => {
    await simulateDelay();
    
    const userIndex = users.findIndex(u => u.id === userId);
    if (userIndex === -1) {
        throw new Error('User not found');
    }
    
    users[userIndex].isActive = true;
    delete users[userIndex].deactivatedAt;
    
    return { success: true };
};

/**
 * Reset a user's password
 * @param {string} userId - User ID
 * @param {string} newPassword - New password
 * @returns {Promise<object>} Updated user without password
 */
export const resetUserPassword = async (userId, newPassword) => {
    await simulateDelay();
    
    const userIndex = users.findIndex(u => u.id === userId);
    if (userIndex === -1) {
        throw new Error('User not found');
    }
    
    users[userIndex].password = newPassword;
    users[userIndex].passwordResetAt = new Date().toISOString();
    
    const { password, ...userWithoutPassword } = users[userIndex];
    return userWithoutPassword;
};

/**
 * Remove a teacher from a class
 * @param {string} teacherId - Teacher ID
 * @param {string} classId - Class ID
 * @returns {Promise<{success: boolean}>} Operation status
 */
export const unassignTeacherFromClass = async (teacherId, classId) => {
    await simulateDelay();
    
    // Get references to original data since classes might have been migrated
    const { classes } = await import('./originalData');
    
    const teacher = users.find(u => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
        throw new Error('Teacher not found');
    }
    
    const classExists = classes.find(c => c.id === classId);
    if (!classExists) {
        throw new Error('Class not found');
    }
    
    // Update class to remove teacher
    const classIndex = classes.findIndex(c => c.id === classId);
    if (classes[classIndex].teacherId === teacherId) {
        classes[classIndex].teacherId = null;
    }
    
    // Update teacher's assigned classes
    const teacherIndex = users.findIndex(u => u.id === teacherId);
    if (users[teacherIndex].assignedClasses) {
        users[teacherIndex].assignedClasses = users[teacherIndex].assignedClasses.filter(id => id !== classId);
    }
    
    return { success: true };
};

/**
 * Update a teacher's assigned classes
 * @param {string} teacherId - Teacher ID
 * @param {Array<string>} classIds - Class IDs to assign
 * @returns {Promise<{success: boolean}>} Operation status
 */
export const updateTeacherClasses = async (teacherId, classIds) => {
    await simulateDelay();
    
    // Get references to original data since classes might have been migrated
    const { classes } = await import('./originalData');
    
    const teacher = users.find(u => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
        throw new Error('Teacher not found');
    }
    
    // Remove teacher from all current classes
    classes.forEach(cls => {
        if (cls.teacherId === teacherId) {
            cls.teacherId = null;
        }
    });
    
    // Assign teacher to new classes
    classIds.forEach(classId => {
        const classIndex = classes.findIndex(c => c.id === classId);
        if (classIndex !== -1) {
            // Check if class is already assigned to another teacher
            if (classes[classIndex].teacherId && classes[classIndex].teacherId !== teacherId) {
                throw new Error(`Class ${classes[classIndex].name} is already assigned to another teacher`);
            }
            classes[classIndex].teacherId = teacherId;
        }
    });
    
    // Update teacher's assigned classes
    const teacherIndex = users.findIndex(u => u.id === teacherId);
    users[teacherIndex].assignedClasses = classIds;
    
    return { success: true };
};

/**
 * Get aggregate statistics about users
 * @returns {Promise<object>} User statistics
 */
export const getBulkUserStats = async () => {
    await simulateDelay();
    
    // Get references to original data since classes might have been migrated
    const { classes } = await import('./originalData');
    
    // Get student count from PII store
    let studentCount = 0;
    
    if (isInitialized) {
      try {
        const students = await getStudentsLocal();
        studentCount = students.length;
      } catch (error) {
        console.error('Failed to get student count:', error);
      }
    }
    
    const activeUsers = users.filter(u => u.isActive);
    const inactiveUsers = users.filter(u => !u.isActive);
    const teachers = activeUsers.filter(u => u.role === 'teacher');
    const headteachers = activeUsers.filter(u => u.role === 'headteacher');
    
    const assignedClasses = classes.filter(c => c.teacherId);
    const unassignedClasses = classes.filter(c => !c.teacherId);
    
    return {
        totalUsers: users.length,
        activeUsers: activeUsers.length,
        inactiveUsers: inactiveUsers.length,
        teachers: teachers.length,
        headteachers: headteachers.length,
        assignedClasses: assignedClasses.length,
        unassignedClasses: unassignedClasses.length,
        totalStudents: studentCount
    };
};

/**
 * Sync all data to cloud storage
 * @returns {Promise<object>} Sync status
 */
export const syncAllData = async () => {
    await simulateDelay();
    
    if (!isInitialized) {
      return { 
        success: false, 
        message: 'API not initialized. Call initializeAPI first.' 
      };
    }
    
    try {
      const result = await performFullSync();
      return {
        success: result.success,
        message: result.success ? 'Sync completed successfully' : 'Sync failed',
        details: result
      };
    } catch (error) {
      console.error('Error during sync:', error);
      return {
        success: false,
        message: `Sync failed: ${error.message}`,
        error: error.message
      };
    }
};