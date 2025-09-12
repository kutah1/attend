import React, { useState, useEffect, useMemo } from 'react';
import { useApi } from '../../hooks/useApi';

const StudentManagement = () => {
    // API Hooks
    const { data: students = [], error: studentsError, isLoading: studentsLoading, call: fetchStudents } = useApi('getStudents');
    const { data: classes = [], error: classesError, isLoading: classesLoading, call: fetchClasses } = useApi('getClasses');
    const { call: addStudent, isLoading: isAdding, error: addError, success: addSuccess } = useApi('addStudent');
    const { call: updateStudent, isLoading: isUpdating, error: updateError, success: updateSuccess } = useApi('updateStudent');
    const { call: importRoster, isLoading: isImporting, error: importError, data: importResult } = useApi('importRoster');
    const { call: downloadTemplate, isLoading: isDownloading, error: downloadError } = useApi('getRosterTemplate');

    // Local state for UI controls and filters
    const [filteredStudents, setFilteredStudents] = useState([]);
    const [gradeFilter, setGradeFilter] = useState('');
    const [genderFilter, setGenderFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('active');
    const [searchTerm, setSearchTerm] = useState('');
    
    // Modal states
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [showRosterModal, setShowRosterModal] = useState(false);

    // Roster import state
    const [rosterFile, setRosterFile] = useState(null);
    
    // Form data
    const [formData, setFormData] = useState({
        studentId: '',
        name: '',
        grade: '',
        gender: '',
        classIds: []
    });

    // Initial data load
    useEffect(() => {
        fetchStudents();
        fetchClasses();
    }, [fetchStudents, fetchClasses]);

    // Filtering logic
    useEffect(() => {
        let filtered = [...students];
        if (gradeFilter) filtered = filtered.filter(s => s.grade === gradeFilter);
        if (genderFilter) filtered = filtered.filter(s => s.gender === genderFilter);
        if (statusFilter) filtered = filtered.filter(s => s.status === statusFilter);
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(s => 
                s.name.toLowerCase().includes(term) ||
                s.student_id.toLowerCase().includes(term)
            );
        }
        setFilteredStudents(filtered);
    }, [students, gradeFilter, genderFilter, statusFilter, searchTerm]);

    const handleCreateStudent = async (e) => {
        e.preventDefault();
        const result = await addStudent(formData);
        if (result?.success) {
            setShowCreateModal(false);
            resetForm();
            fetchStudents(); // Refresh data
        }
    };

    const handleUpdateStudent = async (e) => {
        e.preventDefault();
        const result = await updateStudent(selectedStudent.id, formData);
        if (result?.success) {
            setShowEditModal(false);
            resetForm();
            fetchStudents(); // Refresh data
        }
    };

    const handleArchiveStudent = async (student) => {
        if (window.confirm('Are you sure you want to archive this student? They will be marked as inactive.')) {
            await updateStudent(student.id, { ...student, status: 'inactive' });
            fetchStudents();
        }
    };

    const handleDownloadTemplate = async () => {
        const result = await downloadTemplate();
        if (result?.success) {
            const blob = new Blob([result.data], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'roster-template.csv';
            document.body.appendChild(a);
            a.click();
            a.remove();
        }
    };

    const handleImportRoster = async () => {
        if (!rosterFile) return;
        const uploadFormData = new FormData();
        uploadFormData.append('roster', rosterFile);
        
        const result = await importRoster(uploadFormData);
        if (result?.success) {
            fetchStudents(); // Refresh student list
        }
    };

    const openEditModal = (student) => {
        setSelectedStudent(student);
        setFormData({
            studentId: student.student_id,
            name: student.name,
            grade: student.grade,
            gender: student.gender,
            classIds: student.classes ? student.classes.map(c => c.id) : []
        });
        setShowEditModal(true);
    };

    const resetForm = () => {
        setFormData({ studentId: '', name: '', grade: '', gender: '', classIds: [] });
        setSelectedStudent(null);
    };

    const getClassNames = (student) => {
        if (!student.classes || student.classes.length === 0) return 'No classes assigned';
        return student.classes.map(cls => cls.name).join(', ');
    };

    const combinedError = studentsError || classesError || addError || updateError || importError || downloadError;
    const combinedSuccess = addSuccess || updateSuccess;
    const isLoading = studentsLoading || classesLoading;

    const stats = useMemo(() => ({
        total: students.length,
        grade9: students.filter(s => s.grade === '9').length,
        grade10: students.filter(s => s.grade === '10').length,
        grade11: students.filter(s => s.grade === '11').length,
    }), [students]);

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
                <h2 className="text-2xl font-bold text-gray-900">Student Management</h2>
                <div className="flex space-x-2">
                    <button
                        onClick={() => setShowRosterModal(true)}
                        className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 flex items-center space-x-2"
                    >
                        <span>🔄</span>
                        <span>Manage Roster</span>
                    </button>
                    <button
                        onClick={() => { resetForm(); setShowCreateModal(true); }}
                        className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center space-x-2"
                    >
                        <span>➕</span>
                        <span>Add New Student</span>
                    </button>
                </div>
            </div>

            {/* Error/Success Messages */}
            {combinedError && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex items-center">
                    <span className="mr-2">⚠️</span>
                    {combinedError}
                </div>
            )}
            {combinedSuccess && (
                <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded flex items-center">
                    <span className="mr-2">✅</span>
                    {combinedSuccess}
                </div>
            )}

            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white overflow-hidden shadow rounded-lg p-5">
                    <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Total Students</dt>
                        <dd className="text-lg font-medium text-gray-900">{stats.total}</dd>
                    </dl>
                </div>
                <div className="bg-white overflow-hidden shadow rounded-lg p-5">
                    <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Grade 9</dt>
                        <dd className="text-lg font-medium text-gray-900">{stats.grade9}</dd>
                    </dl>
                </div>
                <div className="bg-white overflow-hidden shadow rounded-lg p-5">
                    <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Grade 10</dt>
                        <dd className="text-lg font-medium text-gray-900">{stats.grade10}</dd>
                    </dl>
                </div>
                <div className="bg-white overflow-hidden shadow rounded-lg p-5">
                    <dl>
                        <dt className="text-sm font-medium text-gray-500 truncate">Grade 11</dt>
                        <dd className="text-lg font-medium text-gray-900">{stats.grade11}</dd>
                    </dl>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white shadow rounded-lg p-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Search Students</label>
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search by name or ID..."
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Status</label>
                        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2">
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="">All</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Grade</label>
                        <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2">
                            <option value="">All Grades</option>
                            <option value="9">Grade 9</option>
                            <option value="10">Grade 10</option>
                            <option value="11">Grade 11</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Gender</label>
                        <select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2">
                            <option value="">All Genders</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                        </select>
                    </div>
                    <div className="flex items-end">
                        <button
                            onClick={() => { setGradeFilter(''); setGenderFilter(''); setSearchTerm(''); setStatusFilter('active'); }}
                            className="w-full bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
                        >
                            Clear Filters
                        </button>
                    </div>
                </div>
            </div>

            {/* Students Table */}
            <div className="bg-white shadow rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Grade</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Gender</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Classes</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredStudents.map((student) => (
                                <tr key={student.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div>
                                            <div className="text-sm font-medium text-gray-900">{student.name}</div>
                                            <div className="text-sm text-gray-500">ID: {student.student_id}</div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${student.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                            {student.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">Grade {student.grade}</span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{student.gender}</td>
                                    <td className="px-6 py-4 text-sm text-gray-900">{getClassNames(student)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <button onClick={() => openEditModal(student)} className="text-blue-600 hover:text-blue-900 mr-4">Edit</button>
                                        {student.status === 'active' && (
                                            <button onClick={() => handleArchiveStudent(student)} className="text-yellow-600 hover:text-yellow-900">Archive</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create/Edit Student Modal */}
            {(showCreateModal || showEditModal) && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">{showCreateModal ? 'Add New Student' : 'Edit Student'}</h3>
                        <form onSubmit={showCreateModal ? handleCreateStudent : handleUpdateStudent} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Student ID</label>
                                <input type="text" required value={formData.studentId} onChange={(e) => setFormData({ ...formData, studentId: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2" placeholder="e.g., S006" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                                <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2" placeholder="Enter full name" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Grade</label>
                                <select value={formData.grade} onChange={(e) => setFormData({ ...formData, grade: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2" required>
                                    <option value="">Select Grade</option>
                                    <option value="9">Grade 9</option>
                                    <option value="10">Grade 10</option>
                                    <option value="11">Grade 11</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                                <select value={formData.gender} onChange={(e) => setFormData({ ...formData, gender: e.target.value })} className="w-full border border-gray-300 rounded-md px-3 py-2" required>
                                    <option value="">Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Classes (Optional)</label>
                                <select multiple value={formData.classIds} onChange={(e) => setFormData({ ...formData, classIds: Array.from(e.target.selectedOptions, option => option.value) })} className="w-full border border-gray-300 rounded-md px-3 py-2 h-24">
                                    {classes.map(cls => <option key={cls.id} value={cls.id}>{cls.name} (Grade {cls.grade})</option>)}
                                </select>
                                <p className="text-xs text-gray-500 mt-1">Hold Ctrl/Cmd to select multiple classes</p>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button type="button" onClick={() => { setShowCreateModal(false); setShowEditModal(false); resetForm(); }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                                <button type="submit" disabled={isAdding || isUpdating} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:bg-gray-400">
                                    {isAdding || isUpdating ? 'Saving...' : (showCreateModal ? 'Create Student' : 'Update Student')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Roster Management Modal */}
            {showRosterModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg max-w-lg w-full mx-4">
                        <h3 className="text-lg font-medium text-gray-900 mb-4">Roster Management</h3>
                        <div className="space-y-4">
                            <div className="p-4 border rounded-md">
                                <h4 className="font-semibold text-gray-800 mb-2">1. Download Template</h4>
                                <p className="text-sm text-gray-600 mb-3">Download the CSV template to ensure your roster is in the correct format.</p>
                                <button onClick={handleDownloadTemplate} disabled={isDownloading} className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300 text-sm disabled:bg-gray-400">
                                    {isDownloading ? 'Downloading...' : 'Download Template'}
                                </button>
                            </div>
                            <div className="p-4 border rounded-md">
                                <h4 className="font-semibold text-gray-800 mb-2">2. Upload Roster</h4>
                                <p className="text-sm text-gray-600 mb-3">Upload the completed CSV file. This will add new students, update existing ones, and mark any students not in the file as inactive.</p>
                                <input type="file" accept=".csv" onChange={(e) => setRosterFile(e.target.files[0])} className="text-sm" />
                            </div>
                            {importResult && (
                                <div className="p-4 bg-blue-50 border-l-4 border-blue-400">
                                    <h4 className="font-bold text-blue-800">Import Summary</h4>
                                    <ul className="list-disc list-inside text-sm text-blue-700 mt-2">
                                        <li>{importResult.studentsAdded} students added</li>
                                        <li>{importResult.studentsUpdated} students updated</li>
                                        <li>{importResult.studentsDeactivated} students marked as inactive</li>
                                    </ul>
                                    {importResult.errors?.length > 0 && (
                                        <div className="mt-2">
                                            <p className="font-semibold text-red-700">Errors:</p>
                                            <ul className="list-disc list-inside text-sm text-red-600">
                                                {importResult.errors.slice(0, 5).map((err, i) => <li key={i}>{err.message || JSON.stringify(err)}</li>)}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="flex justify-end space-x-3 pt-6">
                            <button type="button" onClick={() => { setShowRosterModal(false); setRosterFile(null); }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Close</button>
                            <button type="button" onClick={handleImportRoster} disabled={isImporting || !rosterFile} className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 disabled:bg-gray-400">
                                {isImporting ? 'Importing...' : 'Import Roster'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentManagement;