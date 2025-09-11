import React, { useState, useEffect } from 'react';
import { enhancedApi } from '../../api/enhancedApi';

const UserManagement = () => {
    const [users, setUsers] = useState([]);
    const [classes, setClasses] = useState([]);
    const [filteredUsers, setFilteredUsers] = useState([]);
    const [stats, setStats] = useState({});
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    
    // Filters and search
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    
    // Modal states
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [showClassManagementModal, setShowClassManagementModal] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    
    // Form data
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        role: 'teacher',
        department: '',
        phone: '',
        qualifications: ''
    });
    const [editData, setEditData] = useState({});
    const [passwordData, setPasswordData] = useState({ newPassword: '', confirmPassword: '' });
    const [assignmentData, setAssignmentData] = useState({
        teacherId: '',
        classId: ''
    });
    const [classManagementData, setClassManagementData] = useState({
        teacherId: '',
        selectedClasses: []
    });

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        filterUsers();
    }, [users, roleFilter, statusFilter, searchTerm]);

    const loadData = async () => {
        setIsLoading(true);
        try {
            // Use enhanced API with fallbacks
            const [usersResult, classesResult, statsResult] = await Promise.all([
                enhancedApi.getUsers ? enhancedApi.getUsers({ includeInactive: true }) : 
                    Promise.resolve({ success: false, data: [] }),
                enhancedApi.getClasses ? enhancedApi.getClasses() : 
                    Promise.resolve({ success: false, data: [] }),
                enhancedApi.getBulkUserStats ? enhancedApi.getBulkUserStats() : 
                    Promise.resolve({ success: false, data: {} })
            ]);
            
            setUsers(usersResult.success ? usersResult.data : []);
            setClasses(classesResult.success ? classesResult.data : []);
            setStats(statsResult.success ? statsResult.data : {});
        } catch (err) {
            console.error('Error loading user management data:', err);
            setError('Failed to load data. Please check your connection.');
            setUsers([]);
            setClasses([]);
            setStats({});
        } finally {
            setIsLoading(false);
        }
    };

    const filterUsers = () => {
        let filtered = [...users];
        
        if (roleFilter) {
            filtered = filtered.filter(user => user.role === roleFilter);
        }
        
        if (statusFilter) {
            filtered = filtered.filter(user => 
                statusFilter === 'active' ? user.isActive : !user.isActive
            );
        }
        
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(user => 
                user.name.toLowerCase().includes(term) ||
                user.email.toLowerCase().includes(term) ||
                user.department.toLowerCase().includes(term)
            );
        }
        
        setFilteredUsers(filtered);
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        try {
            await createUser(formData);
            setSuccess('User created successfully!');
            setShowCreateModal(false);
            setFormData({ name: '', email: '', password: '', role: 'teacher', department: '', phone: '', qualifications: '' });
            loadData();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err.message);
        }
    };

    const handleEditUser = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        try {
            await updateUser(selectedUser.id, editData);
            setSuccess('User updated successfully!');
            setShowEditModal(false);
            setSelectedUser(null);
            setEditData({});
            loadData();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err.message);
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        if (passwordData.newPassword !== passwordData.confirmPassword) {
            setError('Passwords do not match');
            return;
        }
        
        try {
            await resetUserPassword(selectedUser.id, passwordData.newPassword);
            setSuccess('Password reset successfully!');
            setShowPasswordModal(false);
            setSelectedUser(null);
            setPasswordData({ newPassword: '', confirmPassword: '' });
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err.message);
        }
    };

    const handleAssignClass = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        try {
            const result = await assignTeacherToClass(assignmentData.teacherId, assignmentData.classId);
            setSuccess(result.message || 'Class assigned successfully!');
            setShowAssignModal(false);
            setAssignmentData({ teacherId: '', classId: '' });
            loadData();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err.message);
        }
    };

    const handleUnassignClass = async (teacherId, classId) => {
        setError('');
        setSuccess('');
        
        try {
            await unassignTeacherFromClass(teacherId, classId);
            setSuccess('Class unassigned successfully!');
            loadData();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err.message);
        }
    };

    const handleUpdateTeacherClasses = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        try {
            await updateTeacherClasses(classManagementData.teacherId, classManagementData.selectedClasses);
            setSuccess('Teacher classes updated successfully!');
            setShowClassManagementModal(false);
            setClassManagementData({ teacherId: '', selectedClasses: [] });
            loadData();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err.message);
        }
    };

    const handleDeactivateUser = async (userId) => {
        setError('');
        setSuccess('');
        
        if (window.confirm('Are you sure you want to deactivate this user?')) {
            try {
                await deactivateUser(userId);
                setSuccess('User deactivated successfully!');
                loadData();
                setTimeout(() => setSuccess(''), 3000);
            } catch (err) {
                setError(err.message);
            }
        }
    };

    const handleReactivateUser = async (userId) => {
        setError('');
        setSuccess('');
        
        try {
            await reactivateUser(userId);
            setSuccess('User reactivated successfully!');
            loadData();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError(err.message);
        }
    };

    const getAssignedClassNames = (user) => {
        if (!user.assignedClasses || user.assignedClasses.length === 0) return 'No classes assigned';
        return user.assignedClasses
            .map(classId => {
                const classInfo = classes.find(c => c.id === classId);
                return classInfo?.name || 'Unknown';
            })
            .join(', ');
    };

    const getUnassignedClasses = () => {
        return classes.filter(c => !c.teacherId);
    };

    const openEditModal = (user) => {
        setSelectedUser(user);
        setEditData({
            name: user.name,
            email: user.email,
            department: user.department,
            phone: user.phone || '',
            qualifications: user.qualifications || ''
        });
        setShowEditModal(true);
    };

    const openPasswordModal = (user) => {
        setSelectedUser(user);
        setPasswordData({ newPassword: '', confirmPassword: '' });
        setShowPasswordModal(true);
    };

    const openClassManagementModal = (user) => {
        setSelectedUser(user);
        setClassManagementData({
            teacherId: user.id,
            selectedClasses: user.assignedClasses || []
        });
        setShowClassManagementModal(true);
    };

    if (isLoading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">User Management</h2>
                    <p className="text-gray-600">Manage teachers, headteachers, and class assignments</p>
                </div>
                <div className="space-x-4">
                    <button
                        onClick={() => setShowAssignModal(true)}
                        className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
                    >
                        Quick Assign Class
                    </button>
                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                    >
                        Add New User
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            {stats.totalUsers > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-lg shadow border">
                        <div className="text-2xl font-bold text-blue-600">{stats.activeUsers}</div>
                        <div className="text-sm text-gray-600">Active Users</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow border">
                        <div className="text-2xl font-bold text-green-600">{stats.teachers}</div>
                        <div className="text-sm text-gray-600">Teachers</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow border">
                        <div className="text-2xl font-bold text-orange-600">{stats.assignedClasses}</div>
                        <div className="text-sm text-gray-600">Assigned Classes</div>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow border">
                        <div className="text-2xl font-bold text-red-600">{stats.unassignedClasses}</div>
                        <div className="text-sm text-gray-600">Unassigned Classes</div>
                    </div>
                </div>
            )}

            {/* Error/Success Messages */}
            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                    {error}
                </div>
            )}
            {success && (
                <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
                    {success}
                </div>
            )}

            {/* Filters */}
            <div className="bg-white shadow rounded-lg p-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Search Users
                        </label>
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search by name, email, or department..."
                            className="w-full border border-gray-300 rounded-md px-3 py-2"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Filter by Role
                        </label>
                        <select
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                            className="w-full border border-gray-300 rounded-md px-3 py-2"
                        >
                            <option value="">All Roles</option>
                            <option value="headteacher">Headteachers</option>
                            <option value="teacher">Teachers</option>
                        </select>
                    </div>
                    <div className="flex items-end">
                        <button
                            onClick={() => {
                                setRoleFilter('');
                                setStatusFilter('');
                                setSearchTerm('');
                            }}
                            className="w-full bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
                        >
                            Clear Filters
                        </button>
                    </div>
                </div>
            </div>

            {/* Users Table */}
            <div className="bg-white shadow rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    User
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Role
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Department
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Assigned Classes
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Status
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredUsers.map((user) => (
                                <tr key={user.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div>
                                            <div className="text-sm font-medium text-gray-900">
                                                {user.name}
                                            </div>
                                            <div className="text-sm text-gray-500">
                                                {user.email}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                            user.role === 'headteacher' 
                                                ? 'bg-purple-100 text-purple-800'
                                                : 'bg-blue-100 text-blue-800'
                                        }`}>
                                            {user.role === 'headteacher' ? 'Headteacher' : 'Teacher'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                        {user.department}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-900">
                                        {getAssignedClassNames(user)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                            user.isActive 
                                                ? 'bg-green-100 text-green-800'
                                                : 'bg-red-100 text-red-800'
                                        }`}>
                                            {user.isActive ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <div className="flex space-x-2">
                                            <button
                                                onClick={() => openEditModal(user)}
                                                className="text-blue-600 hover:text-blue-900"
                                                title="Edit User"
                                            >
                                                ✏️
                                            </button>
                                            {user.role === 'teacher' && (
                                                <button
                                                    onClick={() => openClassManagementModal(user)}
                                                    className="text-green-600 hover:text-green-900"
                                                    title="Manage Classes"
                                                >
                                                    📚
                                                </button>
                                            )}
                                            <button
                                                onClick={() => openPasswordModal(user)}
                                                className="text-orange-600 hover:text-orange-900"
                                                title="Reset Password"
                                            >
                                                🔑
                                            </button>
                                            {user.isActive ? (
                                                <button
                                                    onClick={() => handleDeactivateUser(user.id)}
                                                    className="text-red-600 hover:text-red-900"
                                                    title="Deactivate User"
                                                >
                                                    ❌
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => handleReactivateUser(user.id)}
                                                    className="text-green-600 hover:text-green-900"
                                                    title="Reactivate User"
                                                >
                                                    ✅
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create User Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Create New User</h3>
                        <form onSubmit={handleCreateUser} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Email
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Password
                                </label>
                                <input
                                    type="password"
                                    required
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Role
                                </label>
                                <select
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                >
                                    <option value="teacher">Teacher</option>
                                    <option value="headteacher">Headteacher</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Department
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.department}
                                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                    placeholder="e.g., Mathematics, Science, English"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Phone (Optional)
                                </label>
                                <input
                                    type="tel"
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                    placeholder="+1 (555) 123-4567"
                                />
                            </div>
                            {formData.role === 'teacher' && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Qualifications (Optional)
                                    </label>
                                    <textarea
                                        value={formData.qualifications}
                                        onChange={(e) => setFormData({ ...formData, qualifications: e.target.value })}
                                        className="w-full border border-gray-300 rounded-md px-3 py-2"
                                        rows="2"
                                        placeholder="e.g., M.Ed Mathematics, B.Sc Computer Science"
                                    />
                                </div>
                            )}
                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
                                >
                                    Create User
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Assign Classes Modal */}
            {showAssignModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Assign Class to Teacher</h3>
                        <form onSubmit={handleAssignClass} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Teacher
                                </label>
                                <select
                                    value={assignmentData.teacherId}
                                    onChange={(e) => setAssignmentData({ ...assignmentData, teacherId: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                    required
                                >
                                    <option value="">Select a teacher</option>
                                    {users.filter(u => u.role === 'teacher').map(teacher => (
                                        <option key={teacher.id} value={teacher.id}>
                                            {teacher.name} ({teacher.email})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Class
                                </label>
                                <select
                                    value={assignmentData.classId}
                                    onChange={(e) => setAssignmentData({ ...assignmentData, classId: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                    required
                                >
                                    <option value="">Select a class</option>
                                    {classes.map(cls => (
                                        <option key={cls.id} value={cls.id}>
                                            {cls.name} (Grade {cls.grade})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowAssignModal(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700"
                                >
                                    Assign Class
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit User Modal */}
            {showEditModal && selectedUser && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Edit User Profile</h3>
                        <form onSubmit={handleEditUser} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editData.name || ''}
                                    onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Email
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={editData.email || ''}
                                    onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Department
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editData.department || ''}
                                    onChange={(e) => setEditData({ ...editData, department: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Phone
                                </label>
                                <input
                                    type="tel"
                                    value={editData.phone || ''}
                                    onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                />
                            </div>
                            {selectedUser.role === 'teacher' && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Qualifications
                                    </label>
                                    <textarea
                                        value={editData.qualifications || ''}
                                        onChange={(e) => setEditData({ ...editData, qualifications: e.target.value })}
                                        className="w-full border border-gray-300 rounded-md px-3 py-2"
                                        rows="2"
                                    />
                                </div>
                            )}
                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowEditModal(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
                                >
                                    Update User
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Password Reset Modal */}
            {showPasswordModal && selectedUser && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Reset Password for {selectedUser.name}</h3>
                        <form onSubmit={handleResetPassword} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    New Password
                                </label>
                                <input
                                    type="password"
                                    required
                                    value={passwordData.newPassword}
                                    onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                    minLength="6"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Confirm New Password
                                </label>
                                <input
                                    type="password"
                                    required
                                    value={passwordData.confirmPassword}
                                    onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                    minLength="6"
                                />
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowPasswordModal(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 text-sm font-medium text-white bg-orange-600 border border-transparent rounded-md hover:bg-orange-700"
                                >
                                    Reset Password
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Class Management Modal */}
            {showClassManagementModal && selectedUser && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg max-w-2xl w-full mx-4">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Manage Classes for {selectedUser.name}</h3>
                        <form onSubmit={handleUpdateTeacherClasses} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <h4 className="font-medium text-gray-900 mb-2">Available Classes</h4>
                                    <div className="border border-gray-300 rounded-md p-3 h-48 overflow-y-auto">
                                        {classes.map(cls => (
                                            <div key={cls.id} className="flex items-center space-x-2 mb-2">
                                                <input
                                                    type="checkbox"
                                                    id={`class-${cls.id}`}
                                                    checked={classManagementData.selectedClasses.includes(cls.id)}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setClassManagementData({
                                                                ...classManagementData,
                                                                selectedClasses: [...classManagementData.selectedClasses, cls.id]
                                                            });
                                                        } else {
                                                            setClassManagementData({
                                                                ...classManagementData,
                                                                selectedClasses: classManagementData.selectedClasses.filter(id => id !== cls.id)
                                                            });
                                                        }
                                                    }}
                                                    className="rounded"
                                                />
                                                <label htmlFor={`class-${cls.id}`} className="text-sm">
                                                    {cls.name} (Grade {cls.grade})
                                                    {cls.teacherId && cls.teacherId !== selectedUser.id && (
                                                        <span className="text-red-500 text-xs ml-2">
                                                            (Assigned to another teacher)
                                                        </span>
                                                    )}
                                                </label>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <h4 className="font-medium text-gray-900 mb-2">Currently Assigned</h4>
                                    <div className="border border-gray-300 rounded-md p-3 h-48 overflow-y-auto bg-gray-50">
                                        {classManagementData.selectedClasses.length > 0 ? (
                                            classManagementData.selectedClasses.map(classId => {
                                                const cls = classes.find(c => c.id === classId);
                                                return cls ? (
                                                    <div key={classId} className="flex items-center justify-between mb-2 p-2 bg-white rounded">
                                                        <span className="text-sm">{cls.name} (Grade {cls.grade})</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => setClassManagementData({
                                                                ...classManagementData,
                                                                selectedClasses: classManagementData.selectedClasses.filter(id => id !== classId)
                                                            })}
                                                            className="text-red-600 hover:text-red-800 text-xs"
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                ) : null;
                                            })
                                        ) : (
                                            <p className="text-gray-500 text-sm">No classes assigned</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowClassManagementModal(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700"
                                >
                                    Update Classes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserManagement;
