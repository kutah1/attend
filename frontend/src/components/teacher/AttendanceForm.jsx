import React, { useState, useEffect, useCallback } from 'react';
import { enhancedApi } from '../../api/enhancedApi';

const AttendanceForm = () => {
    const [classes, setClasses] = useState([]);
    const [students, setStudents] = useState([]);
    const [selectedClass, setSelectedClass] = useState('');
    const [attendanceData, setAttendanceData] = useState({});
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        const fetchClasses = async () => {
            try {
                const data = await enhancedApi.getClasses();
                setClasses(data);
            } catch (err) {
                setError('Failed to load classes.');
            }
        };
        fetchClasses();
    }, []);

    const fetchStudentsForClass = useCallback(async (classId) => {
        if (!classId) {
            setStudents([]);
            return;
        }
        setIsLoading(true);
        try {
            // Only fetch active students for attendance
            const allStudents = await enhancedApi.getStudents({ classId });
            const activeStudents = allStudents.filter(s => s.status === 'active');
            setStudents(activeStudents);
            // Initialize attendance data
            const initialData = {};
            activeStudents.forEach(student => {
                initialData[student.id] = { status: 'present', notes: '' };
            });
            setAttendanceData(initialData);
        } catch (err) {
            setError('Failed to load students for the selected class.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStudentsForClass(selectedClass);
    }, [selectedClass, fetchStudentsForClass]);

    const handleAttendanceChange = (studentId, field, value) => {
        setAttendanceData(prev => ({
            ...prev,
            [studentId]: {
                ...prev[studentId],
                [field]: value,
            },
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        setSuccess('');

        const recordsToSubmit = Object.entries(attendanceData).map(([studentId, data]) => ({
            studentId,
            classId: selectedClass,
            date,
            status: data.status,
            notes: data.notes,
        }));

        try {
            await enhancedApi.addAttendance(recordsToSubmit);
            setSuccess('Attendance submitted successfully!');
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError('Failed to submit attendance.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <h1 className="text-3xl font-bold text-gray-800 mb-6">Take Attendance</h1>

            {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4">{error}</div>}
            {success && <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative mb-4">{success}</div>}

            <div className="bg-white p-4 rounded-lg shadow mb-6 flex items-center space-x-4">
                <div>
                    <label htmlFor="class-select" className="block text-sm font-medium text-gray-700">Select Class</label>
                    <select
                        id="class-select"
                        value={selectedClass}
                        onChange={(e) => setSelectedClass(e.target.value)}
                        className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                    >
                        <option value="">-- Select a Class --</option>
                        {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                <div>
                    <label htmlFor="date-picker" className="block text-sm font-medium text-gray-700">Date</label>
                    <input
                        type="date"
                        id="date-picker"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="mt-1 block w-full pl-3 pr-3 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                    />
                </div>
            </div>

            {selectedClass && (
                <form onSubmit={handleSubmit}>
                    <div className="overflow-x-auto bg-white rounded-lg shadow">
                        <table className="min-w-full">
                            <thead>
                                <tr className="bg-gray-50">
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student Name</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Notes</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {isLoading ? (
                                    <tr><td colSpan="3" className="text-center py-8 text-gray-500">Loading students...</td></tr>
                                ) : students.length > 0 ? (
                                    students.map(student => (
                                        <tr key={student.id}>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{student.name}</td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <select
                                                    value={attendanceData[student.id]?.status || 'present'}
                                                    onChange={(e) => handleAttendanceChange(student.id, 'status', e.target.value)}
                                                    className="w-full p-2 border rounded-md bg-white"
                                                >
                                                    <option value="present">Present</option>
                                                    <option value="absent">Absent</option>
                                                    <option value="late">Late</option>
                                                </select>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <input
                                                    type="text"
                                                    value={attendanceData[student.id]?.notes || ''}
                                                    onChange={(e) => handleAttendanceChange(student.id, 'notes', e.target.value)}
                                                    className="w-full p-2 border rounded-md"
                                                    placeholder="Optional notes..."
                                                />
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr><td colSpan="3" className="text-center py-8 text-gray-500">No active students found in this class.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <div className="mt-6 flex justify-end">
                        <button
                            type="submit"
                            disabled={isLoading || students.length === 0}
                            className="px-6 py-2 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-gray-400"
                        >
                            Submit Attendance
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};

export default AttendanceForm;
