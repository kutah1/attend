import React, { useState, useEffect, useMemo, Component } from 'react';
import { useAuth } from '../contexts/AuthContext';
import useApi from '../hooks/useApi';
import { getTodayDateString } from '../utils/date';
import UserManagement from '../components/admin/UserManagement';
import StudentManagement from '../components/admin/StudentManagement';
import { FiAlertTriangle } from 'react-icons/fi';
import AnalyticsDashboard from '../components/analytics/SimplifiedAnalyticsDashboard';

// Error boundary remains the same
class AnalyticsErrorBoundary extends Component {
    // ... (existing error boundary code)
}

const HeadteacherDashboard = () => {
    const { user, logout } = useAuth();
    const [activeTab, setActiveTab] = useState('dashboard');

    // --- API Hooks ---
    const { data: studentsData, isLoading: isLoadingStudents, error: studentsError } = useApi('student');
    const { data: classesData, isLoading: isLoadingClasses, error: classesError } = useApi('class');
    const { findAll: getAttendance, data: attendanceData, isLoading: isLoadingAttendance, error: attendanceError } = useApi('attendance');
    const { data: systemStats, isLoading: isLoadingStats, error: statsError } = useApi('system/stats');

    // --- Effects ---
    useEffect(() => {
        // Fetch initial data on component mount
        getAttendance({ date: getTodayDateString() });
    }, [getAttendance]);

    // --- Memoized Data Processing ---
    const stats = useMemo(() => {
        if (isLoadingStats || !systemStats) {
            return { totalStudents: 0, totalClasses: 0, presentToday: 0, absentToday: 0 };
        }
        const todayStats = systemStats.attendance.find(s => s.date === getTodayDateString()) || {};
        return {
            totalStudents: systemStats.totalStudents || 0,
            totalClasses: systemStats.totalClasses || 0,
            presentToday: todayStats.present || 0,
            absentToday: todayStats.absent || 0,
        };
    }, [systemStats, isLoadingStats]);

    const recentAttendance = useMemo(() => {
        if (!attendanceData || !studentsData || !classesData) return [];
        
        const studentMap = new Map(studentsData.map(s => [s.id, s.name]));
        const classMap = new Map(classesData.map(c => [c.id, c.name]));

        return attendanceData.map(att => ({
            ...att,
            studentName: studentMap.get(att.studentId) || 'Unknown',
            className: classMap.get(att.classId) || 'Unknown',
        })).slice(0, 10);
    }, [attendanceData, studentsData, classesData]);

    const isLoading = isLoadingStudents || isLoadingClasses || isLoadingAttendance || isLoadingStats;
    const componentError = studentsError || classesError || attendanceError || statsError;

    // --- Event Handlers ---
    const handleDownloadTodaysAttendance = async () => {
        try {
            const today = getTodayDateString();
            // This part remains tricky as useApi is not designed for blob responses.
            // A direct call to a modified backendApi or a dedicated download function is better.
            // For now, we can assume a function `downloadReport` exists in enhancedApi.
            // await enhancedApi.downloadReport(`/attendance/export?date=${today}`, `attendance-${today}.csv`);
            alert("Download functionality would be implemented here.");
        } catch (error) {
            console.error('Failed to download attendance report:', error);
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'present': return 'text-green-600 bg-green-100';
            case 'absent': return 'text-red-600 bg-red-100';
            case 'late': return 'text-yellow-600 bg-yellow-100';
            default: return 'text-gray-600 bg-gray-100';
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white shadow">
                <div className="px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center py-6">
                        <h1 className="text-2xl font-bold text-gray-900">Headteacher Dashboard</h1>
                        <div className="flex items-center space-x-4">
                            <span className="text-gray-700">Welcome, {user?.email}</span>
                            <button
                                onClick={handleDownloadTodaysAttendance}
                                className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                            >
                                Download Today's Attendance
                            </button>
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

            {/* Tab Navigation (remains the same) */}
            <div className="bg-white border-b">
                {/* ... existing tab navigation JSX ... */}
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {componentError && (
                    <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-6" role="alert">
                        <p className="font-bold">An error occurred</p>
                        <p>{componentError.message}</p>
                    </div>
                )}

                {activeTab === 'dashboard' && (
                    <>
                        {isLoading ? (
                            <div className="text-center py-8">
                                <div className="text-lg text-gray-600">Loading dashboard...</div>
                            </div>
                        ) : (
                            <>
                                {/* Stats Cards (remains the same) */}
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                                    {/* ... existing stats cards JSX using `stats` object ... */}
                                </div>

                                {/* Recent Attendance (remains the same) */}
                                <div className="bg-white shadow rounded-lg">
                                    {/* ... existing recent attendance table JSX using `recentAttendance` ... */}
                                </div>
                            </>
                        )}
                    </>
                )}
                
                {activeTab === 'users' && <UserManagement />}
                {activeTab === 'students' && <StudentManagement />}
                {activeTab === 'analytics' && (
                    <div className="analytics-tab-container">
                        <AnalyticsErrorBoundary>
                            <AnalyticsDashboard />
                        </AnalyticsErrorBoundary>
                    </div>
                )}
            </div>
        </div>
    );
};

export default HeadteacherDashboard;