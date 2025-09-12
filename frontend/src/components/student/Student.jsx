import React, { useState, useEffect, useMemo } from 'react';
import { useApi } from '../../hooks/useApi';
import { FiSearch, FiX, FiEdit, FiTrash2, FiPlus, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import LoadingSpinner from '../LoadingSpinner';

const StudentFormModal = ({ isOpen, onClose, onSave, student, classes, isLoading }) => {
    const getInitialFormData = () => ({
        name: '',
        studentId: '',
        grade: '',
        gender: 'Other',
        classIds: [],
    });

    const [formData, setFormData] = useState(getInitialFormData());
    const [formErrors, setFormErrors] = useState({});

    useEffect(() => {
        if (isOpen) {
            if (student) {
                setFormData({ ...student, classIds: student.classes?.map(c => c.id) || [] });
            } else {
                setFormData(getInitialFormData());
            }
            setFormErrors({});
        }
    }, [student, isOpen]);

    const validate = () => {
        const errors = {};
        if (!formData.name?.trim()) errors.name = "Name is required.";
        if (!formData.studentId?.trim()) errors.studentId = "Student ID is required.";
        if (!formData.grade?.trim()) errors.grade = "Grade is required.";
        if (formData.classIds.length === 0) errors.classIds = "At least one class must be selected.";
        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!validate()) return;
        const success = await onSave(formData);
        if (success) {
            onClose();
        }
    };

    if (!isOpen) return null;

    const handleClassChange = (classId) => {
        setFormData(prev => {
            const newClassIds = prev.classIds.includes(classId)
                ? prev.classIds.filter(id => id !== classId)
                : [...prev.classIds, classId];
            return { ...prev, classIds: newClassIds };
        });
    };

    return (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-50 backdrop-blur-sm flex justify-center items-center z-50">
            <div className="bg-white rounded-lg shadow-xl p-6 max-w-lg w-full m-4">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-2xl font-bold text-gray-800">{student ? 'Edit Student' : 'Add New Student'}</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-800"><FiX className="w-6 h-6" /></button>
                </div>
                <form onSubmit={handleSave} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Full Name</label>
                        <input type="text" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} className={`mt-1 block w-full border rounded-md shadow-sm p-2 ${formErrors.name ? 'border-red-500' : 'border-gray-300'}`} />
                        {formErrors.name && <p className="text-red-500 text-xs mt-1">{formErrors.name}</p>}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Student ID</label>
                            <input type="text" value={formData.studentId || ''} onChange={e => setFormData({ ...formData, studentId: e.target.value })} className={`mt-1 block w-full border rounded-md shadow-sm p-2 ${formErrors.studentId ? 'border-red-500' : 'border-gray-300'}`} />
                            {formErrors.studentId && <p className="text-red-500 text-xs mt-1">{formErrors.studentId}</p>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Grade</label>
                            <input type="text" value={formData.grade || ''} onChange={e => setFormData({ ...formData, grade: e.target.value })} className={`mt-1 block w-full border rounded-md shadow-sm p-2 ${formErrors.grade ? 'border-red-500' : 'border-gray-300'}`} />
                            {formErrors.grade && <p className="text-red-500 text-xs mt-1">{formErrors.grade}</p>}
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Gender</label>
                        <select value={formData.gender || 'Other'} onChange={e => setFormData({ ...formData, gender: e.target.value })} className="mt-1 block w-full border-gray-300 rounded-md shadow-sm p-2">
                            <option>Male</option>
                            <option>Female</option>
                            <option>Other</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Classes</label>
                        <div className={`mt-2 grid grid-cols-2 md:grid-cols-3 gap-2 p-2 border rounded-md ${formErrors.classIds ? 'border-red-500' : 'border-gray-300'}`}>
                            {(classes || []).map(c => (
                                <label key={c.id} className="flex items-center space-x-2 text-sm">
                                    <input type="checkbox" checked={formData.classIds.includes(c.id)} onChange={() => handleClassChange(c.id)} className="rounded" />
                                    <span>{c.name}</span>
                                </label>
                            ))}
                        </div>
                        {formErrors.classIds && <p className="text-red-500 text-xs mt-1">{formErrors.classIds}</p>}
                    </div>
                    <div className="flex justify-end space-x-3 pt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300">Cancel</button>
                        <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700" disabled={isLoading}>
                            {isLoading ? 'Saving...' : 'Save'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const Student = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingStudent, setEditingStudent] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // API Hooks
    const { data: students, isLoading: studentsLoading, error: studentsError, call: fetchStudents } = useApi('getStudents');
    const { data: classes, isLoading: classesLoading, error: classesError } = useApi('getClasses', { autoTrigger: true });
    const { isLoading: isDeleting, error: deleteError, call: deleteStudentApi } = useApi('deleteStudent');
    const { isLoading: isUpdating, error: updateError, call: updateStudentApi } = useApi('updateStudent');
    const { isLoading: isAdding, error: addError, call: addStudentApi } = useApi('addStudent');

    const isLoading = studentsLoading || classesLoading;
    const mutationLoading = isDeleting || isUpdating || isAdding;
    const error = studentsError || classesError || deleteError || updateError || addError;

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

    const handleAdd = () => {
        setEditingStudent(null);
        setIsModalOpen(true);
    };

    const handleEdit = (student) => {
        setEditingStudent(student);
        setIsModalOpen(true);
    };

    const handleDelete = async (studentId) => {
        if (window.confirm("Are you sure you want to delete this student?")) {
            const result = await deleteStudentApi(studentId);
            if (result.success) {
                fetchStudents();
            }
        }
    };

    const handleSave = async (studentData) => {
        let result;
        if (studentData.id) {
            result = await updateStudentApi(studentData.id, studentData);
        } else {
            result = await addStudentApi(studentData);
        }
        
        if (result.success) {
            fetchStudents();
            return true;
        }
        return false;
    };

    const filteredStudents = useMemo(() => {
        return (students || []).filter(student =>
            student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            student.studentId.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [searchTerm, students]);

    const paginatedStudents = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredStudents.slice(startIndex, startIndex + itemsPerPage);
    }, [filteredStudents, currentPage]);

    const totalPages = Math.ceil(filteredStudents.length / itemsPerPage);

    if (isLoading) {
        return <LoadingSpinner />;
    }

    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold text-gray-800">Manage Students</h1>
                <button onClick={handleAdd} className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-md shadow-sm hover:bg-indigo-700">
                    <FiPlus className="mr-2" /> Add Student
                </button>
            </div>

            {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">{error}</div>}

            <div className="relative mb-6">
                <FiSearch className="absolute top-3 left-4 text-gray-400" />
                <input
                    type="text"
                    placeholder="Search by name or ID..."
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    className="w-full pl-12 pr-4 py-3 border rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
            </div>

            <div className="overflow-x-auto bg-white rounded-lg shadow">
                <table className="min-w-full">
                    <thead>
                        <tr className="bg-gray-50">
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student ID</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Grade</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Classes</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {paginatedStudents.map(student => (
                            <tr key={student.id} className="hover:bg-gray-50">
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{student.studentId}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-800">{student.name}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{student.grade}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                    {student.classes?.slice(0, 2).map(c => c.name).join(', ')}
                                    {student.classes?.length > 2 && ` +${student.classes.length - 2} more`}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-4">
                                    <button onClick={() => handleEdit(student)} className="text-indigo-600 hover:text-indigo-900" disabled={mutationLoading}><FiEdit /></button>
                                    <button onClick={() => handleDelete(student.id)} className="text-red-600 hover:text-red-900" disabled={mutationLoading}><FiTrash2 /></button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {totalPages > 1 && (
                <div className="flex justify-between items-center mt-4">
                    <span className="text-sm text-gray-700">
                        Showing {((currentPage - 1) * itemsPerPage) + 1}-
                        {Math.min(currentPage * itemsPerPage, filteredStudents.length)} of {filteredStudents.length}
                    </span>
                    <div className="flex items-center space-x-2">
                        <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2 disabled:opacity-50"><FiChevronLeft /></button>
                        <span>Page {currentPage} of {totalPages}</span>
                        <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-2 disabled:opacity-50"><FiChevronRight /></button>
                    </div>
                </div>
            )}

            <StudentFormModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSave={handleSave}
                student={editingStudent}
                classes={classes}
                isLoading={mutationLoading}
            />
        </div>
    );
};

export default Student;