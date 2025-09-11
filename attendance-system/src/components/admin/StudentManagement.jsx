import React, { useState, useEffect } from 'react';
import { enhancedApi } from '../../api/enhancedApi';

const StudentManagement = () => {
    const [students, setStudents] = useState([]);
    const [classes, setClasses] = useState([]);
    const [filteredStudents, setFilteredStudents] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    
    // Filters and search
    const [gradeFilter, setGradeFilter] = useState('');
    const [genderFilter, setGenderFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('active'); // Default to active
    const [searchTerm, setSearchTerm] = useState('');
    
    // Modal states
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [showRosterModal, setShowRosterModal] = useState(false);

    // Roster import state
    const [rosterFile, setRosterFile] = useState(null);
    const [importResult, setImportResult] = useState(null);
    const [isImporting, setIsImporting] = useState(false);
    
    // Form data
    const [formData, setFormData] = useState({
        studentId: '',
        name: '',
        grade: '',
        gender: '',
        classIds: []
    });

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        filterStudents();
    }, [students, gradeFilter, genderFilter, statusFilter, searchTerm]);

    const loadData = async () => {
        setIsLoading(true);
        try {
            const [studentsResult, classesResult] = await Promise.all([
                enhancedApi.getStudents(),
                enhancedApi.getClasses()
            ]);
            setStudents(studentsResult.success ? studentsResult.data : []);
            setClasses(classesResult.success ? classesResult.data : []);
        } catch (err) {
            setError('Failed to load data');
        } finally {
            setIsLoading(false);
        }
    };

    const filterStudents = () => {
        let filtered = [...students];
        
        if (gradeFilter) {
            filtered = filtered.filter(student => student.grade === gradeFilter);
        }
        
        if (genderFilter) {
            filtered = filtered.filter(student => student.gender === genderFilter);
        }

        if (statusFilter) {
            filtered = filtered.filter(student => student.status === statusFilter);
        }
        
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filtered = filtered.filter(student => 
                student.name.toLowerCase().includes(term) ||
                student.studentId.toLowerCase().includes(term)
            );
        }
        
        setFilteredStudents(filtered);
    };

    const handleCreateStudent = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        try {
            const result = await enhancedApi.addStudent(formData);
            if (result.success) {
                setSuccess('Student created successfully!');
                setShowCreateModal(false);
                resetForm();
                loadData();
                setTimeout(() => setSuccess(''), 3000);
            } else {
                setError(result.error || 'Failed to create student');
            }
        } catch (err) {
            setError(err.message);
        }
    };

    const handleUpdateStudent = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        try {
            const result = await enhancedApi.updateStudent(selectedStudent.id, formData);
            if (result.success) {
                setSuccess('Student updated successfully!');
                setShowEditModal(false);
                resetForm();
                loadData();
                setTimeout(() => setSuccess(''), 3000);
            } else {
                setError(result.error || 'Failed to update student');
            }
        } catch (err) {
            setError(err.message);
        }
    };

    const handleArchiveStudent = async (student) => {
        if (window.confirm('Are you sure you want to archive this student? They will be marked as inactive.')) {
            try {
                const result = await enhancedApi.updateStudent(student.id, { ...student, status: 'inactive' });
                if (result.success) {
                    setSuccess('Student archived successfully!');
                    loadData();
                    setTimeout(() => setSuccess(''), 3000);
                } else {
                    setError(result.error || 'Failed to archive student');
                }
            } catch (err) {
                setError('Failed to archive student');
            }
        }
    };

    const handleDeleteStudent = async (studentId) => {
        if (window.confirm('Are you sure you want to delete this student? This action cannot be undone.')) {
            try {
                const result = await enhancedApi.deleteStudent(studentId);
                if (result.success) {
                    setSuccess('Student deleted successfully!');
                    loadData();
                    setTimeout(() => setSuccess(''), 3000);
                } else {
                    setError(result.error || 'Failed to delete student');
                }
            } catch (err) {
                setError('Failed to delete student');
            }
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            const result = await enhancedApi.get('/admin/roster-template');
            const blob = new Blob([result.data], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'roster-template.csv';
            document.body.appendChild(a);
            a.click();
            a.remove();
        } catch (err) {
            setError('Failed to download template.');
        }
    };

    const handleImportRoster = async () => {
        if (!rosterFile) {
            setError('Please select a file to import.');
            return;
        }
        setIsImporting(true);
        setError('');
        setImportResult(null);

        const uploadFormData = new FormData();
        uploadFormData.append('roster', rosterFile);

        try {
            const result = await enhancedApi.post('/admin/import-roster', uploadFormData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (result.success) {
                setImportResult(result.data);
                loadData(); // Refresh student list
            } else {
                setError(result.error || 'Failed to import roster.');
            }
        } catch (err) {
            setError(err.message || 'An unexpected error occurred during import.');
        } finally {
            setIsImporting(false);
        }
    };

    const openEditModal = (student) => {
        setSelectedStudent(student);
        setFormData({
            studentId: student.studentId,
            name: student.name,
            grade: student.grade,
            gender: student.gender,
            classIds: student.classes ? student.classes.map(c => c.id) : []
        });
        setShowEditModal(true);
    };

    const resetForm = () => {
        setFormData({
            studentId: '',
            name: '',
            grade: '',
            gender: '',
            classIds: []
        });
        setSelectedStudent(null);
    };

    const getClassNames = (student) => {
        if (!student.classes || student.classes.length === 0) return 'No classes assigned';
        return student.classes.map(cls => cls.name).join(', ');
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
                        onClick={() => setShowCreateModal(true)}
                        className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center space-x-2"
                    >
                        <span>➕</span>
                        <span>Add New Student</span>
                    </button>
                </div>
            </div>

            {/* Error/Success Messages */}
            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex items-center">
                    <span className="mr-2">⚠️</span>
                    {error}
                </div>
            )}
            {success && (
                <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded flex items-center">
                    <span className="mr-2">✅</span>
                    {success}
                </div>
            )}

            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white overflow-hidden shadow rounded-lg">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0">
                                <div className="w-8 h-8 bg-blue-500 rounded-md flex items-center justify-center">
                                    <span className="text-white text-sm font-bold">👥</span>
                                </div>
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Total Students</dt>
                                    <dd className="text-lg font-medium text-gray-900">{students.length}</dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="bg-white overflow-hidden shadow rounded-lg">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0">
                                <div className="w-8 h-8 bg-green-500 rounded-md flex items-center justify-center">
                                    <span className="text-white text-sm font-bold">📚</span>
                                </div>
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Grade 9</dt>
                                    <dd className="text-lg font-medium text-gray-900">
                                        {students.filter(s => s.grade === '9').length}
                                    </dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="bg-white overflow-hidden shadow rounded-lg">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0">
                                <div className="w-8 h-8 bg-purple-500 rounded-md flex items-center justify-center">
                                    <span className="text-white text-sm font-bold">📖</span>
                                </div>
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Grade 10</dt>
                                    <dd className="text-lg font-medium text-gray-900">
                                        {students.filter(s => s.grade === '10').length}
                                    </dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="bg-white overflow-hidden shadow rounded-lg">
                    <div className="p-5">
                        <div className="flex items-center">
                            <div className="flex-shrink-0">
                                <div className="w-8 h-8 bg-orange-500 rounded-md flex items-center justify-center">
                                    <span className="text-white text-sm font-bold">🎓</span>
                                </div>
                            </div>
                            <div className="ml-5 w-0 flex-1">
                                <dl>
                                    <dt className="text-sm font-medium text-gray-500 truncate">Grade 11</dt>
                                    <dd className="text-lg font-medium text-gray-900">
                                        {students.filter(s => s.grade === '11').length}
                                    </dd>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white shadow rounded-lg p-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Search Students
                        </label>
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search by name or ID..."
                            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Filter by Status
                        </label>
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="w-full border border-gray-300 rounded-md px-3 py-2"
                        >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="">All</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Filter by Grade
                        </label>
                        <select
                            value={gradeFilter}
                            onChange={(e) => setGradeFilter(e.target.value)}
                            className="w-full border border-gray-300 rounded-md px-3 py-2"
                        >
                            <option value="">All Grades</option>
                            <option value="9">Grade 9</option>
                            <option value="10">Grade 10</option>
                            <option value="11">Grade 11</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Filter by Gender
                        </label>
                        <select
                            value={genderFilter}
                            onChange={(e) => setGenderFilter(e.target.value)}
                            className="w-full border border-gray-300 rounded-md px-3 py-2"
                        >
                            <option value="">All Genders</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                        </select>
                    </div>
                    <div className="flex items-end">
                        <button
                            onClick={() => {
                                setGradeFilter('');
                                setGenderFilter('');
                                setSearchTerm('');
                                setStatusFilter('active');
                            }}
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
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Student
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Status
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Grade
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Gender
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Classes
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredStudents.map((student) => (
                                <tr key={student.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div>
                                            <div className="text-sm font-medium text-gray-900">
                                                {student.name}
                                            </div>
                                            <div className="text-sm text-gray-500">
                                                ID: {student.studentId}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                            student.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                        }`}>
                                            {student.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                                            Grade {student.grade}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                        {student.gender}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-900">
                                        {getClassNames(student)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <button
                                            onClick={() => openEditModal(student)}
                                            className="text-blue-600 hover:text-blue-900 mr-4"
                                        >
                                            Edit
                                        </button>
                                        {student.status === 'active' && (
                                            <button
                                                onClick={() => handleArchiveStudent(student)}
                                                className="text-yellow-600 hover:text-yellow-900"
                                            >
                                                Archive
                                            </button>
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
                        <h3 className="text-lg font-medium text-gray-900 mb-4">
                            {showCreateModal ? 'Add New Student' : 'Edit Student'}
                        </h3>
                        <form onSubmit={showCreateModal ? handleCreateStudent : handleUpdateStudent} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Student ID
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.studentId}
                                    onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                    placeholder="e.g., S006"
                                />
                            </div>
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
                                    placeholder="Enter full name"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Grade
                                </label>
                                <select
                                    value={formData.grade}
                                    onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                    required
                                >
                                    <option value="">Select Grade</option>
                                    <option value="9">Grade 9</option>
                                    <option value="10">Grade 10</option>
                                    <option value="11">Grade 11</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Gender
                                </label>
                                <select
                                    value={formData.gender}
                                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2"
                                    required
                                >
                                    <option value="">Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Classes (Optional)
                                </label>
                                <select
                                    multiple
                                    value={formData.classIds}
                                    onChange={(e) => {
                                        const selectedOptions = Array.from(e.target.selectedOptions, option => option.value);
                                        setFormData({ ...formData, classIds: selectedOptions });
                                    }}
                                    className="w-full border border-gray-300 rounded-md px-3 py-2 h-24"
                                >
                                    {classes.map(cls => (
                                        <option key={cls.id} value={cls.id}>
                                            {cls.name} (Grade {cls.grade})
                                        </option>
                                    ))}
                                </select>
                                <p className="text-xs text-gray-500 mt-1">Hold Ctrl/Cmd to select multiple classes</p>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCreateModal(false);
                                        setShowEditModal(false);
                                        resetForm();
                                    }}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
                                >
                                    {showCreateModal ? 'Create Student' : 'Update Student'}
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
                        <h3 className="text-lg font-medium text-gray-900 mb-4">
                            Roster Management
                        </h3>
                        
                        <div className="space-y-4">
                            <div className="p-4 border rounded-md">
                                <h4 className="font-semibold text-gray-800 mb-2">1. Download Template</h4>
                                <p className="text-sm text-gray-600 mb-3">
                                    Download the CSV template to ensure your roster is in the correct format.
                                </p>
                                <button
                                    onClick={handleDownloadTemplate}
                                    className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300 text-sm"
                                >
                                    Download Template
                                </button>
                            </div>

                            <div className="p-4 border rounded-md">
                                <h4 className="font-semibold text-gray-800 mb-2">2. Upload Roster</h4>
                                <p className="text-sm text-gray-600 mb-3">
                                    Upload the completed CSV file. This will add new students, update existing ones, and mark any students not in the file as inactive.
                                </p>
                                <input 
                                    type="file"
                                    accept=".csv"
                                    onChange={(e) => setRosterFile(e.target.files[0])}
                                    className="text-sm"
                                />
                            </div>

                            {importResult && (
                                <div className="p-4 bg-blue-50 border-l-4 border-blue-400">
                                    <h4 className="font-bold text-blue-800">Import Summary</h4>
                                    <ul className="list-disc list-inside text-sm text-blue-700 mt-2">
                                        <li>{importResult.studentsAdded} students added</li>
                                        <li>{importResult.studentsUpdated} students updated</li>
                                        <li>{importResult.studentsDeactivated} students marked as inactive</li>
                                    </ul>
                                    {importResult.errors && importResult.errors.length > 0 && (
                                        <div className="mt-2">
                                            <p className="font-semibold text-red-700">Errors:</p>
                                            <ul className="list-disc list-inside text-sm text-red-600">
                                                {importResult.errors.slice(0, 5).map((err, i) => <li key={i}>{err}</li>)}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end space-x-3 pt-6">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowRosterModal(false);
                                    setImportResult(null);
                                    setRosterFile(null);
                                }}
                                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                onClick={handleImportRoster}
                                disabled={isImporting || !rosterFile}
                                className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 disabled:bg-gray-400"
                            >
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
