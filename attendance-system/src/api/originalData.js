// originalData.js
// This file preserves the original in-memory data for migration purposes

// In-memory data store
export const students = [
    { id: '1', studentId: 'S001', name: 'John Doe', grade: '9', gender: 'Male' },
    { id: '2', studentId: 'S002', name: 'Jane Smith', grade: '9', gender: 'Female' },
    { id: '3', studentId: 'S003', name: 'Peter Jones', grade: '10', gender: 'Male' },
    { id: '4', studentId: 'S004', name: 'Mary Williams', grade: '10', gender: 'Female' },
    { id: '5', studentId: 'S005', name: 'David Brown', grade: '11', gender: 'Male' },
];

// User management system
export const users = [
    { 
        id: '1', 
        email: 'headteacher@school.edu', 
        password: 'admin123', 
        role: 'headteacher', 
        name: 'Dr. Sarah Johnson',
        department: 'Administration',
        isActive: true,
        createdAt: '2025-01-15T00:00:00Z',
        permissions: ['view_all_classes', 'manage_teachers', 'view_reports', 'manage_students']
    },
    { 
        id: '2', 
        email: 'teacher@school.edu', 
        password: 'teacher123', 
        role: 'teacher', 
        name: 'Mr. John Smith',
        department: 'Mathematics',
        isActive: true,
        createdAt: '2025-02-01T00:00:00Z',
        assignedClasses: ['101', '102'],
        permissions: ['view_assigned_classes', 'mark_attendance', 'view_class_reports']
    },
    { 
        id: '3', 
        email: 'physics.teacher@school.edu', 
        password: 'physics123', 
        role: 'teacher', 
        name: 'Ms. Emily Davis',
        department: 'Science',
        isActive: true,
        createdAt: '2025-02-15T00:00:00Z',
        assignedClasses: ['102', '301'],
        permissions: ['view_assigned_classes', 'mark_attendance', 'view_class_reports']
    }
];

export const classes = [
    { id: '101', name: 'Math 101', grade: '9', teacherId: '2' },
    { id: '102', name: 'Physics 101', grade: '9', teacherId: '3' },
    { id: '103', name: 'English 101', grade: '9', teacherId: null },
    { id: '201', name: 'History 202', grade: '10', teacherId: null },
    { id: '202', name: 'Geography 202', grade: '10', teacherId: null },
    { id: '301', name: 'Chemistry 301', grade: '11', teacherId: '3' },
    { id: '302', name: 'Biology 301', grade: '11', teacherId: null },
];

export const studentClasses = [
    { studentId: '1', classId: '101' },
    { studentId: '1', classId: '102' },
    { studentId: '2', classId: '102' },
    { studentId: '2', classId: '103' },
    { studentId: '3', classId: '201' },
    { studentId: '4', classId: '202' },
    { studentId: '5', classId: '301' },
    { studentId: '5', classId: '302' },
];

// Session definitions for international schools
export const sessions = [
    { id: 'morning', name: 'Morning Session', startTime: '08:00', endTime: '12:00', isActive: true },
    { id: 'afternoon', name: 'Afternoon Session', startTime: '13:00', endTime: '17:00', isActive: true },
    { id: 'evening', name: 'Evening Session', startTime: '18:00', endTime: '21:00', isActive: false }
];

export const attendanceRecords = [
    { id: 'att1', studentId: '1', classId: '101', date: '2025-09-08', session: 'morning', status: 'present', notes: '', timestamp: '2025-09-08T08:30:00Z' },
    { id: 'att2', studentId: '2', classId: '102', date: '2025-09-08', session: 'morning', status: 'absent', notes: 'Feeling unwell', timestamp: '2025-09-08T08:30:00Z' },
    { id: 'att3', studentId: '1', classId: '101', date: '2025-09-07', session: 'afternoon', status: 'present', notes: '', timestamp: '2025-09-07T13:30:00Z' },
    { id: 'att4', studentId: '1', classId: '101', date: '2025-09-08', session: 'afternoon', status: 'late', notes: 'Traffic jam', timestamp: '2025-09-08T13:45:00Z' }
];

const simulateDelay = () => new Promise(resolve => setTimeout(resolve, 500));

// --- User Management Functions ---
export const authenticateUser = async (email, password) => {
    await simulateDelay();
    const user = users.find(u => u.email === email && u.password === password && u.isActive);
    if (!user) {
        throw new Error('Invalid credentials');
    }
    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
};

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

export const getUserById = async (userId) => {
    await simulateDelay();
    const user = users.find(u => u.id === userId && u.isActive);
    if (!user) {
        throw new Error('User not found');
    }
    const { password, ...userWithoutPassword } = user;
    return userWithoutPassword;
};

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

export const assignTeacherToClass = async (teacherId, classId) => {
    await simulateDelay();
    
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

export const getTeacherClasses = async (teacherId) => {
    await simulateDelay();
    
    const teacher = users.find(u => u.id === teacherId && u.role === 'teacher');
    if (!teacher) {
        throw new Error('Teacher not found');
    }
    
    const assignedClasses = classes.filter(c => c.teacherId === teacherId);
    return assignedClasses;
};

export const deactivateUser = async (userId) => {
    await simulateDelay();
    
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

export const unassignTeacherFromClass = async (teacherId, classId) => {
    await simulateDelay();
    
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

export const updateTeacherClasses = async (teacherId, classIds) => {
    await simulateDelay();
    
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

export const getBulkUserStats = async () => {
    await simulateDelay();
    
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
        totalStudents: students.length
    };
};
