import React, { useState, useMemo, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import LoadingSpinner from '../components/LoadingSpinner';
import { FiFilter, FiDownload, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";

const AttendanceRecords = () => {
    const [filters, setFilters] = useState({
        date: new Date(),
        classId: '',
        status: ''
    });
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 15;

    const { data: records, isLoading: recordsLoading, error: recordsError, call: fetchRecords } = useApi('getAttendanceRecords');
    const { data: classes, isLoading: classesLoading, error: classesError } = useApi('getClasses', { autoTrigger: true });

    useEffect(() => {
        fetchRecords({ date: filters.date.toISOString().split('T')[0] });
    }, [filters.date, fetchRecords]);

    const isLoading = recordsLoading || classesLoading;
    const error = recordsError || classesError;

    const handleFilterChange = (key, value) => {
        setFilters(prev => ({ ...prev, [key]: value }));
        setCurrentPage(1);
    };

    const filteredRecords = useMemo(() => {
        if (!records) return [];
        return records.filter(record => {
            const classMatch = !filters.classId || record.class.id.toString() === filters.classId;
            const statusMatch = !filters.status || record.status === filters.status;
            return classMatch && statusMatch;
        });
    }, [records, filters.classId, filters.status]);

    const paginatedRecords = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredRecords.slice(startIndex, startIndex + itemsPerPage);
    }, [filteredRecords, currentPage]);

    const totalPages = Math.ceil(filteredRecords.length / itemsPerPage);

    const downloadCSV = () => {
        const headers = ["Student ID", "Student Name", "Class", "Status", "Time"];
        const csvRows = [
            headers.join(','),
            ...filteredRecords.map(r => [r.student.studentId, r.student.name, r.class.name, r.status, new Date(r.timestamp).toLocaleTimeString()].join(','))
        ];
        const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `attendance_records_${filters.date.toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    if (isLoading && !records) return <LoadingSpinner />;
    if (error) return <div className="text-red-500 p-4">Error loading data: {error}</div>;

    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold text-gray-800">Attendance Records</h1>
                <button onClick={downloadCSV} className="flex items-center px-4 py-2 bg-green-600 text-white rounded-md shadow-sm hover:bg-green-700" disabled={filteredRecords.length === 0}>
                    <FiDownload className="mr-2" /> Download CSV
                </button>
            </div>

            <div className="bg-white p-4 rounded-lg shadow-md mb-6 flex flex-wrap items-center gap-4">
                <FiFilter className="text-gray-500" />
                <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-gray-700">Date:</label>
                    <DatePicker
                        selected={filters.date}
                        onChange={date => handleFilterChange('date', date)}
                        className="w-full p-2 border rounded-md"
                    />
                </div>
                <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-gray-700">Class:</label>
                    <select
                        value={filters.classId}
                        onChange={e => handleFilterChange('classId', e.target.value)}
                        className="w-full p-2 border rounded-md"
                    >
                        <option value="">All Classes</option>
                        {classes?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-gray-700">Status:</label>
                    <select
                        value={filters.status}
                        onChange={e => handleFilterChange('status', e.target.value)}
                        className="w-full p-2 border rounded-md"
                    >
                        <option value="">All Statuses</option>
                        <option value="Present">Present</option>
                        <option value="Absent">Absent</option>
                        <option value="Late">Late</option>
                        <option value="Excused">Excused</option>
                    </select>
                </div>
                {isLoading && <LoadingSpinner />}
            </div>

            <div className="overflow-x-auto bg-white rounded-lg shadow">
                <table className="min-w-full">
                    <thead>
                        <tr className="bg-gray-50">
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student ID</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student Name</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Class</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {paginatedRecords.map(record => (
                            <tr key={record.id} className="hover:bg-gray-50">
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{record.student.studentId}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-800">{record.student.name}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{record.class.name}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm">
                                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                                        ${record.status === 'Present' ? 'bg-green-100 text-green-800' :
                                        record.status === 'Absent' ? 'bg-red-100 text-red-800' :
                                        record.status === 'Late' ? 'bg-yellow-100 text-yellow-800' :
                                        'bg-gray-100 text-gray-800'}`}>
                                        {record.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(record.timestamp).toLocaleTimeString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {totalPages > 1 && (
                <div className="flex justify-between items-center mt-4">
                    <span className="text-sm text-gray-700">
                        Showing {((currentPage - 1) * itemsPerPage) + 1}-
                        {Math.min(currentPage * itemsPerPage, filteredRecords.length)} of {filteredRecords.length}
                    </span>
                    <div className="flex items-center space-x-2">
                        <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2 disabled:opacity-50"><FiChevronLeft /></button>
                        <span>Page {currentPage} of {totalPages}</span>
                        <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-2 disabled:opacity-50"><FiChevronRight /></button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AttendanceRecords;