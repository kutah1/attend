import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { enhancedApi } from '../../api/enhancedApi';
// Icons removed - using text labels instead

const statusStyles = {
    present: 'bg-green-100 text-green-800',
    absent: 'bg-red-100 text-red-800',
    late: 'bg-yellow-100 text-yellow-800',
    unknown: 'bg-gray-100 text-gray-800',
};

const Attendance = () => {
    const [records, setRecords] = useState([]);
    const [classes, setClasses] = useState([]);
    const [students, setStudents] = useState([]);
    const [filters, setFilters] = useState({
        searchTerm: '',
        classId: 'all',
        dateFrom: '',
        dateTo: '',
    });
    const [error, setError] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 15;

    const fetchInitialData = useCallback(async () => {
        setIsLoading(true);
        try {
            const [attendanceData, classesData, studentsData] = await Promise.all([
                enhancedApi.getAttendance(),
                enhancedApi.getClasses(),
                enhancedApi.getStudents()
            ]);

            const studentMap = new Map(studentsData.map(s => [s.id, s]));
            const classMap = new Map(classesData.map(c => [c.id, c]));

            const enrichedRecords = attendanceData.map(rec => ({
                ...rec,
                studentName: studentMap.get(rec.studentId)?.name || 'Unknown Student',
                className: classMap.get(rec.classId)?.name || 'Unknown Class',
            }));

            setRecords(enrichedRecords);
            setClasses(classesData);
            setStudents(studentsData);
        } catch (err) {
            setError("Failed to load attendance records.");
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchInitialData();
    }, [fetchInitialData]);

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value }));
        setCurrentPage(1);
    };

    const filteredRecords = useMemo(() => {
        return records.filter(record => {
            const searchTermMatch = filters.searchTerm ? record.studentName.toLowerCase().includes(filters.searchTerm.toLowerCase()) : true;
            const classMatch = filters.classId !== 'all' ? record.classId === filters.classId : true;
            const dateFromMatch = filters.dateFrom ? record.date >= filters.dateFrom : true;
            const dateToMatch = filters.dateTo ? record.date <= filters.dateTo : true;
            return searchTermMatch && classMatch && dateFromMatch && dateToMatch;
        });
    }, [records, filters]);

    const paginatedRecords = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredRecords.slice(startIndex, startIndex + itemsPerPage);
    }, [filteredRecords, currentPage, itemsPerPage]);

    const totalPages = Math.ceil(filteredRecords.length / itemsPerPage);

    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <h1 className="text-3xl font-bold text-gray-800 mb-6">View Attendance Records</h1>

            {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4">{error}</div>}

            <div className="bg-white p-4 rounded-lg shadow mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="relative">
                        <FiSearch className="absolute top-3 left-3 text-gray-400" />
                        <input
                            type="text"
                            name="searchTerm"
                            placeholder="Search by student name..."
                            value={filters.searchTerm}
                            onChange={handleFilterChange}
                            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                    <select name="classId" value={filters.classId} onChange={handleFilterChange} className="w-full p-2 border rounded-lg bg-white">
                        <option value="all">All Classes</option>
                        {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <input type="date" name="dateFrom" value={filters.dateFrom} onChange={handleFilterChange} className="w-full p-2 border rounded-lg" />
                    <input type="date" name="dateTo" value={filters.dateTo} onChange={handleFilterChange} className="w-full p-2 border rounded-lg" />
                </div>
            </div>

            <div className="overflow-x-auto bg-white rounded-lg shadow">
                <table className="min-w-full">
                    <thead>
                        <tr className="bg-gray-50">
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Class</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Notes</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {isLoading ? (
                            <tr><td colSpan="5" className="text-center py-8 text-gray-500">Loading records...</td></tr>
                        ) : paginatedRecords.length > 0 ? (
                            paginatedRecords.map(record => (
                                <tr key={record.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{record.date}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-800">{record.studentName}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{record.className}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${statusStyles[record.status.toLowerCase()] || statusStyles.unknown}`}>
                                            {record.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{record.notes}</td>
                                </tr>
                            ))
                        ) : (
                            <tr><td colSpan="5" className="text-center py-8 text-gray-500">No records found for the selected filters.</td></tr>
                        )}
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

export default Attendance;