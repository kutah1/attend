import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { enhancedApi } from '../api/enhancedApi';
import { getTodayDateString } from '../utils/date';

const TeacherDashboard = () => {
    const { user, logout } = useAuth();
    const [students, setStudents] = useState([]);
    const [classes, setClasses] = useState([]);
    const [sessions, setSessions] = useState([]);
    const [selectedClass, setSelectedClass] = useState('');
    const [selectedSession, setSelectedSession] = useState('');
    const [selectedDate, setSelectedDate] = useState(getTodayDateString());
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        loadClasses();
        loadSessions();
    }, []);

    useEffect(() => {
        if (selectedClass && selectedSession) {
            loadStudentsAndAttendance();
        }
    }, [selectedClass, selectedSession, selectedDate]);

    const loadClasses = async () => {
        try {
            const result = await enhancedApi.getClasses({ teacherId: user?.id });
            const classData = result.success ? result.data : result;
            setClasses(Array.isArray(classData) ? classData : []);
            if (classData.length > 0) {
                setSelectedClass(classData[0].id);
            }
        } catch (err) {
            setError('Failed to load classes');
        }
    };

    const loadSessions = async () => {
        try {
            const result = await enhancedApi.getSessions();
            const sessionData = result.success ? result.data : result;
            setSessions(Array.isArray(sessionData) ? sessionData : []);
            if (sessionData.length > 0) {
                setSelectedSession(sessionData[0].id);
            }
        } catch (err) {
            setError('Failed to load sessions');
        }
    };

    const loadStudentsAndAttendance = async () => {
        if (!selectedClass || !selectedSession) return;
        
        setIsLoading(true);
        try {
            const [studentData, attendanceData] = await Promise.all([
                getStudents({ classId: selectedClass }),
                getAttendance({ classId: selectedClass, date: selectedDate, session: selectedSession })
            ]);

            const attendanceMap = new Map(attendanceData.map(att => [att.studentId, att]));
            
            const mergedStudents = studentData.map(student => ({
                ...student,
                status: attendanceMap.get(student.id)?.status || 'unmarked',
                notes: attendanceMap.get(student.id)?.notes || ''
            }));

            setStudents(mergedStudents);
        } catch (err) {
            setError('Failed to load student data');
        } finally {
            setIsLoading(false);
        }
    };

    const handleStatusChange = (studentId, status) => {
        setStudents(prev => 
            prev.map(student => 
                student.id === studentId ? { ...student, status } : student
            )
        );
    };

    const handleNotesChange = (studentId, notes) => {
        setStudents(prev => 
            prev.map(student => 
                student.id === studentId ? { ...student, notes } : student
            )
        );
    };

    const handleSaveAttendance = async () => {
        const attendanceRecords = students
            .filter(student => student.status !== 'unmarked')
            .map(student => ({
                studentId: student.id,
                classId: selectedClass,
                date: selectedDate,
                session: selectedSession,
                status: student.status,
                notes: student.notes
            }));

        if (attendanceRecords.length === 0) {
            setError('No attendance data to save');
            return;
        }

        try {
            await upsertAttendance(attendanceRecords);
            setSuccess('Attendance saved successfully!');
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError('Failed to save attendance');
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white shadow">
                <div className="px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center py-6">
                        <h1 className="text-2xl font-bold text-gray-900">Teacher Dashboard</h1>
                        <div className="flex items-center space-x-4">
                            <span className="text-gray-700">Welcome, {user?.email}</span>
                            <button
                                onClick={logout}
                                className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700"
                            >
                                Logout
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Error/Success Messages */}
                {error && (
                    <div className="mb-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex items-center">
                        <span className="mr-2">⚠️</span>
                        {error}
                    </div>
                )}
                {success && (
                    <div className="mb-4 bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded flex items-center">
                        <span className="mr-2">✅</span>
                        {success}
                    </div>
                )}

                {/* Quick Stats */}
                {selectedClass && students.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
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
                                            <span className="text-white text-sm font-bold">✓</span>
                                        </div>
                                    </div>
                                    <div className="ml-5 w-0 flex-1">
                                        <dl>
                                            <dt className="text-sm font-medium text-gray-500 truncate">Present</dt>
                                            <dd className="text-lg font-medium text-gray-900">
                                                {students.filter(s => s.status === 'present').length}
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
                                        <div className="w-8 h-8 bg-red-500 rounded-md flex items-center justify-center">
                                            <span className="text-white text-sm font-bold">✗</span>
                                        </div>
                                    </div>
                                    <div className="ml-5 w-0 flex-1">
                                        <dl>
                                            <dt className="text-sm font-medium text-gray-500 truncate">Absent</dt>
                                            <dd className="text-lg font-medium text-gray-900">
                                                {students.filter(s => s.status === 'absent').length}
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
                                        <div className="w-8 h-8 bg-yellow-500 rounded-md flex items-center justify-center">
                                            <span className="text-white text-sm font-bold">⏰</span>
                                        </div>
                                    </div>
                                    <div className="ml-5 w-0 flex-1">
                                        <dl>
                                            <dt className="text-sm font-medium text-gray-500 truncate">Late</dt>
                                            <dd className="text-lg font-medium text-gray-900">
                                                {students.filter(s => s.status === 'late').length}
                                            </dd>
                                        </dl>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Controls */}
                <div className="bg-white shadow rounded-lg p-6 mb-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Class
                            </label>
                            <select
                                value={selectedClass}
                                onChange={(e) => setSelectedClass(e.target.value)}
                                className="w-full border border-gray-300 rounded-md px-3 py-2"
                            >
                                <option value="">Select a class</option>
                                {classes.map(cls => (
                                    <option key={cls.id} value={cls.id}>{cls.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Date
                            </label>
                            <input
                                type="date"
                                value={selectedDate}
                                onChange={(e) => setSelectedDate(e.target.value)}
                                className="w-full border border-gray-300 rounded-md px-3 py-2"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Session
                            </label>
                            <select
                                value={selectedSession}
                                onChange={(e) => setSelectedSession(e.target.value)}
                                className="w-full border border-gray-300 rounded-md px-3 py-2"
                            >
                                <option value="">Select a session</option>
                                {sessions.map(session => (
                                    <option key={session.id} value={session.id}>
                                        {session.name} ({session.timeRange})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="flex items-end">
                            <button
                                onClick={handleSaveAttendance}
                                disabled={!selectedClass || !selectedDate || !selectedSession}
                                className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                            >
                                Save Attendance
                            </button>
                        </div>
                    </div>
                    
                    {/* Bulk Actions */}
                    {students.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-3">
                            <button
                                onClick={() => {
                                    setStudents(prev => prev.map(s => ({ ...s, status: 'present' })));
                                }}
                                className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 text-sm font-medium"
                            >
                                Mark All Present
                            </button>
                            <button
                                onClick={() => {
                                    setStudents(prev => prev.map(s => ({ ...s, status: 'absent' })));
                                }}
                                className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 text-sm font-medium"
                            >
                                Mark All Absent
                            </button>
                            <button
                                onClick={() => {
                                    setStudents(prev => prev.map(s => ({ ...s, status: 'unmarked' })));
                                }}
                                className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 text-sm font-medium"
                            >
                                Clear All
                            </button>
                        </div>
                    )}
                </div>

                {/* Students Table */}
                <div className="bg-white shadow rounded-lg overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Student
                                </th>
                                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Attendance
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Notes
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {isLoading ? (
                                <tr>
                                    <td colSpan="3" className="px-6 py-4 text-center">
                                        Loading...
                                    </td>
                                </tr>
                            ) : students.length > 0 ? (
                                students.map(student => (
                                    <tr key={student.id}>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-medium text-gray-900">
                                                {student.name}
                                            </div>
                                            <div className="text-sm text-gray-500">
                                                ID: {student.studentId}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-center">
                                            <div className="flex justify-center space-x-2">
                                                <button
                                                    onClick={() => handleStatusChange(student.id, 'present')}
                                                    className={`px-3 py-1 rounded text-sm ${
                                                        student.status === 'present'
                                                            ? 'bg-green-600 text-white'
                                                            : 'bg-gray-200 text-gray-700 hover:bg-green-100'
                                                    }`}
                                                >
                                                    Present
                                                </button>
                                                <button
                                                    onClick={() => handleStatusChange(student.id, 'absent')}
                                                    className={`px-3 py-1 rounded text-sm ${
                                                        student.status === 'absent'
                                                            ? 'bg-red-600 text-white'
                                                            : 'bg-gray-200 text-gray-700 hover:bg-red-100'
                                                    }`}
                                                >
                                                    Absent
                                                </button>
                                                <button
                                                    onClick={() => handleStatusChange(student.id, 'late')}
                                                    className={`px-3 py-1 rounded text-sm ${
                                                        student.status === 'late'
                                                            ? 'bg-yellow-600 text-white'
                                                            : 'bg-gray-200 text-gray-700 hover:bg-yellow-100'
                                                    }`}
                                                >
                                                    Late
                                                </button>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <input
                                                type="text"
                                                value={student.notes}
                                                onChange={(e) => handleNotesChange(student.id, e.target.value)}
                                                placeholder="Add notes..."
                                                className="w-full border border-gray-300 rounded px-3 py-1 text-sm"
                                            />
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="3" className="px-6 py-4 text-center text-gray-500">
                                        No students found. Please select a class.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default TeacherDashboard;