import React, { useState, useEffect, useMemo } from 'react';
import { useApi } from '../../hooks/useApi';

const UserManagement = () => {
    // API Hooks
    const { data: users = [], error: usersError, isLoading: usersLoading, call: fetchUsers } = useApi('getUsers');
    const { data: classes = [], error: classesError, isLoading: classesLoading, call: fetchClasses } = useApi('getClasses');
    const { data: stats = {}, error: statsError, isLoading: statsLoading, call: fetchStats } = useApi('getBulkUserStats');
    const { call: createUser, isLoading: isCreating, error: createError, success: createSuccess } = useApi('createUser');
    const { call: updateUser, isLoading: isUpdating, error: updateError, success: updateSuccess } = useApi('updateUser');
    const { call: resetPassword, isLoading: isResetting, error: resetError, success: resetSuccess } = useApi('resetUserPassword');
    const { call: assignClass, isLoading: isAssigning, error: assignError, success: assignSuccess } = useApi('assignTeacherToClass');
    const { call: updateTeacherClasses, isLoading: isUpdatingClasses, error: updateClassesError, success: updateClassesSuccess } = useApi('updateTeacherClasses');
    const { call: deactivateUser, isLoading: isDeactivating, error: deactivateError, success: deactivateSuccess } = useApi('deactivateUser');
    const { call: reactivateUser, isLoading: isReactivating, error: reactivateError, success: reactivateSuccess } = useApi('reactivateUser');

    // Local state for UI controls and filters
    const [filteredUsers, setFilteredUsers] = useState([]);
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('active');
    const [searchTerm, setSearchTerm] = useState('');
    
    // Modal states
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [showClassManagementModal, setShowClassManagementModal] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);
    
    // Form data
    const [formData, setFormData] = useState({ name: '', email: '', password: '', role: 'teacher', department: '', phone: '', qualifications: '' });
    const [passwordData, setPasswordData] = useState({ newPassword: '', confirmPassword: '' });
    const [assignmentData, setAssignmentData] = useState({ teacherId: '', classId: '' });
    const [classManagementData, setClassManagementData] = useState({ teacherId: '', selectedClasses: [] });

    // Initial data load
    useEffect(() => {
        fetchUsers({ includeInactive: true });
        fetchClasses();
        fetchStats();
    }, [fetchUsers, fetchClasses, fetchStats]);

    // Filtering logic
    useEffect(() => {
        let filtered = [...users];
        if (roleFilter) filtered = filtered.filter(u => u.role === roleFilter);
        if (statusFilter) filtered = filtered.filter(u => (statusFilter === 'active' ? u.is_active : !u.is_active));
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(u => 
                u.name.toLowerCase().includes(term) ||
                u.email.toLowerCase().includes(term) ||
                (u.department && u.department.toLowerCase().includes(term))
            );
        }
        setFilteredUsers(filtered);
    }, [users, roleFilter, statusFilter, searchTerm]);

    const refreshData = () => {
        fetchUsers({ includeInactive: true });
        fetchClasses();
        fetchStats();
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        const result = await createUser(formData);
        if (result?.success) {
            setShowCreateModal(false);
            setFormData({ name: '', email: '', password: '', role: 'teacher', department: '', phone: '', qualifications: '' });
            refreshData();
        }
    };

    const handleEditUser = async (e) => {
        e.preventDefault();
        const result = await updateUser(selectedUser.id, formData);
        if (result?.success) {
            setShowEditModal(false);
            setSelectedUser(null);
            refreshData();
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        if (passwordData.newPassword !== passwordData.confirmPassword) {
            // This should be handled by a form-level error state
            return;
        }
        const result = await resetPassword(selectedUser.id, passwordData.newPassword);
        if (result?.success) {
            setShowPasswordModal(false);
            setSelectedUser(null);
            setPasswordData({ newPassword: '', confirmPassword: '' });
        }
    };

    const handleAssignClass = async (e) => {
        e.preventDefault();
        const result = await assignClass(assignmentData.teacherId, assignmentData.classId);
        if (result?.success) {
            setShowAssignModal(false);
            setAssignmentData({ teacherId: '', classId: '' });
            refreshData();
        }
    };

    const handleUpdateTeacherClasses = async (e) => {
        e.preventDefault();
        const result = await updateTeacherClasses(classManagementData.teacherId, classManagementData.selectedClasses);
        if (result?.success) {
            setShowClassManagementModal(false);
            setClassManagementData({ teacherId: '', selectedClasses: [] });
            refreshData();
        }
    };

    const handleDeactivateUser = async (userId) => {
        if (window.confirm('Are you sure you want to deactivate this user?')) {
            const result = await deactivateUser(userId);
            if (result?.success) refreshData();
        }
    };

    const handleReactivateUser = async (userId) => {
        const result = await reactivateUser(userId);
        if (result?.success) refreshData();
    };

    const openEditModal = (user) => {
        setSelectedUser(user);
        setFormData({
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
            selectedClasses: user.assigned_classes || []
        });
        setShowClassManagementModal(true);
    };

    const getAssignedClassNames = (user) => {
        if (!user.assigned_classes || user.assigned_classes.length === 0) return 'No classes assigned';
        return user.assigned_classes
            .map(classId => classes.find(c => c.id === classId)?.name || 'Unknown')
            .join(', ');
    };

    const combinedError = usersError || classesError || statsError || createError || updateError || resetError || assignError || updateClassesError || deactivateError || reactivateError;
    const combinedSuccess = createSuccess || updateSuccess || resetSuccess || assignSuccess || updateClassesSuccess || deactivateSuccess || reactivateSuccess;
    const isLoading = usersLoading || classesLoading || statsLoading;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">User Management</h2>
                    <p className="text-gray-600">Manage teachers, headteachers, and class assignments</p>
                </div>
                <div className="space-x-4">
                    <button onClick={() => setShowAssignModal(true)} className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700">Quick Assign Class</button>
                    <button onClick={() => setShowCreateModal(true)} className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">Add New User</button>
                </div>
            </div>

            {/* Stats Cards */}
            {stats.totalUsers > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-lg shadow border"><div className="text-2xl font-bold text-blue-600">{stats.activeUsers}</div><div className="text-sm text-gray-600">Active Users</div></div>
                    <div className="bg-white p-4 rounded-lg shadow border"><div className="text-2xl font-bold text-green-600">{stats.teachers}</div><div className="text-sm text-gray-600">Teachers</div></div>
                    <div className="bg-white p-4 rounded-lg shadow border"><div className="text-2xl font-bold text-orange-600">{stats.assignedClasses}</div><div className="text-sm text-gray-600">Assigned Classes</div></div>
                    <div className="bg-white p-4 rounded-lg shadow border"><div className="text-2xl font-bold text-red-600">{stats.unassignedClasses}</div><div className="text-sm text-gray-600">Unassigned Classes</div></div>
                </div>
            )}

            {/* Error/Success Messages */}
            {combinedError && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">{combinedError}</div>}
            {combinedSuccess && <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">{combinedSuccess}</div>}

            {/* Filters */}
            <div className="bg-white shadow rounded-lg p-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Search Users</label>
                        <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search..." className="w-full border border-gray-300 rounded-md px-3 py-2" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Role</label>
                        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2">
                            <option value="">All Roles</option>
                            <option value="headteacher">Headteachers</option>
                            <option value="teacher">Teachers</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Status</label>
                        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2">
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="">All</option>
                        </select>
                    </div>
                    <div className="flex items-end">
                        <button onClick={() => { setRoleFilter(''); setStatusFilter('active'); setSearchTerm(''); }} className="w-full bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700">Clear Filters</button>
                    </div>
                </div>
            </div>

            {/* Users Table */}
            <div className="bg-white shadow rounded-lg overflow-hidden">
                {isLoading ? (
                    <div className="flex justify-center items-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">User</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Department</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Assigned Classes</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {filteredUsers.map((user) => (
                                    <tr key={user.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-medium text-gray-900">{user.name}</div>
                                            <div className="text-sm text-gray-500">{user.email}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${user.role === 'headteacher' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                                                {user.role === 'headteacher' ? 'Headteacher' : 'Teacher'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{user.department}</td>
                                        <td className="px-6 py-4 text-sm text-gray-900">{getAssignedClassNames(user)}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${user.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                                {user.is_active ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                            <div className="flex space-x-2">
                                                <button onClick={() => openEditModal(user)} className="text-blue-600 hover:text-blue-900" title="Edit">✏️</button>
                                                {user.role === 'teacher' && <button onClick={() => openClassManagementModal(user)} className="text-green-600 hover:text-green-900" title="Manage Classes">📚</button>}
                                                <button onClick={() => openPasswordModal(user)} className="text-orange-600 hover:text-orange-900" title="Reset Password">🔑</button>
                                                {user.is_active ? <button onClick={() => handleDeactivateUser(user.id)} disabled={isDeactivating} className="text-red-600 hover:text-red-900" title="Deactivate">❌</button> : <button onClick={() => handleReactivateUser(user.id)} disabled={isReactivating} className="text-green-600 hover:text-green-900" title="Reactivate">✅</button>}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Create User Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Create New User</h3>
                        <form onSubmit={handleCreateUser} className="space-y-4">
                            <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Name" className="w-full border border-gray-300 rounded-md px-3 py-2" />
                            <input type="email" required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="Email" className="w-full border border-gray-300 rounded-md px-3 py-2" />
                            <input type="password" required value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} placeholder="Password" className="w-full border border-gray-300 rounded-md px-3 py-2" />
                            <select value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2">
                                <option value="teacher">Teacher</option>
                                <option value="headteacher">Headteacher</option>
                            </select>
                            <input type="text" required value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value })} placeholder="Department" className="w-full border border-gray-300 rounded-md px-3 py-2" />
                            <div className="flex justify-end space-x-3 pt-4">
                                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                                <button type="submit" disabled={isCreating} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-gray-400">{isCreating ? 'Creating...' : 'Create User'}</button>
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
                            <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2" />
                            <input type="email" required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2" />
                            <input type="text" required value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2" />
                            <div className="flex justify-end space-x-3 pt-4">
                                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                                <button type="submit" disabled={isUpdating} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-gray-400">{isUpdating ? 'Updating...' : 'Update User'}</button>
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
                            <input type="password" required value={passwordData.newPassword} onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })} placeholder="New Password" className="w-full border border-gray-300 rounded-md px-3 py-2" />
                            <input type="password" required value={passwordData.confirmPassword} onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })} placeholder="Confirm New Password" className="w-full border border-gray-300 rounded-md px-3 py-2" />
                            <div className="flex justify-end space-x-3 pt-4">
                                <button type="button" onClick={() => setShowPasswordModal(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                                <button type="submit" disabled={isResetting} className="px-4 py-2 text-sm font-medium text-white bg-orange-600 rounded-md hover:bg-orange-700 disabled:bg-gray-400">{isResetting ? 'Resetting...' : 'Reset Password'}</button>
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
                            <select value={assignmentData.teacherId} onChange={(e) => setAssignmentData({ ...assignmentData, teacherId: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2" required>
                                <option value="">Select a teacher</option>
                                {users.filter(u => u.role === 'teacher').map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}
                            </select>
                            <select value={assignmentData.classId} onChange={(e) => setAssignmentData({ ...assignmentData, classId: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2" required>
                                <option value="">Select a class</option>
                                {classes.map(cls => <option key={cls.id} value={cls.id}>{cls.name}</option>)}
                            </select>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button type="button" onClick={() => setShowAssignModal(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                                <button type="submit" disabled={isAssigning} className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 disabled:bg-gray-400">{isAssigning ? 'Assigning...' : 'Assign Class'}</button>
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
                            <div className="border border-gray-300 rounded-md p-3 h-48 overflow-y-auto">
                                {classes.map(cls => (
                                    <div key={cls.id} className="flex items-center space-x-2 mb-2">
                                        <input type="checkbox" id={`class-${cls.id}`} checked={classManagementData.selectedClasses.includes(cls.id)} onChange={(e) => {
                                            const newSelection = e.target.checked ? [...classManagementData.selectedClasses, cls.id] : classManagementData.selectedClasses.filter(id => id !== cls.id);
                                            setClassManagementData({ ...classManagementData, selectedClasses: newSelection });
                                        }} className="rounded" />
                                        <label htmlFor={`class-${cls.id}`} className="text-sm">{cls.name} (Grade {cls.grade})</label>
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button type="button" onClick={() => setShowClassManagementModal(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                                <button type="submit" disabled={isUpdatingClasses} className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 disabled:bg-gray-400">{isUpdatingClasses ? 'Updating...' : 'Update Classes'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserManagement;
