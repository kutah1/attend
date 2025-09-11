import React, { useState, useEffect, Component } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { enhancedApi } from '../api/enhancedApi';
import { getTodayDateString } from '../utils/date';
import UserManagement from '../components/admin/UserManagement';
import StudentManagement from '../components/admin/StudentManagement';
import { FiAlertTriangle } from 'react-icons/fi';

// Import the simplified AnalyticsDashboard component
import AnalyticsDashboard from '../components/analytics/SimplifiedAnalyticsDashboard';

// Error boundary for catching errors in the analytics dashboard
class AnalyticsErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }
    
    static getDerivedStateFromError(error) {
        return { hasError: true };
    }
    
    componentDidCatch(error, errorInfo) {
        console.error('Analytics Dashboard Error:', error, errorInfo);
        this.setState({ error });
    }
    
    render() {
        if (this.state.hasError) {
            return (
                <div className="bg-red-50 p-6 rounded-lg shadow-md">
                    <div className="flex items-center">
                        <FiAlertTriangle className="h-8 w-8 text-red-500" />
                        <div className="ml-4">
                            <h3 className="text-lg font-medium text-red-800">Analytics Dashboard Error</h3>
                            <p className="text-sm text-red-700 mt-1">
                                There was an error rendering the analytics dashboard.
                            </p>
                            <button 
                                onClick={() => this.setState({ hasError: false })} 
                                className="mt-3 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                            >
                                Try Again
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        
        return this.props.children;
    }
}

const HeadteacherDashboard = () => {
    const { user, logout } = useAuth();
    const [stats, setStats] = useState({
        totalStudents: 0,
        totalClasses: 0,
        presentToday: 0,
        absentToday: 0
    });
    const [recentAttendance, setRecentAttendance] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('dashboard');

    useEffect(() => {
        loadDashboardData();
    }, []);

    const loadDashboardData = async () => {
        setIsLoading(true);
        try {
            const [studentsResult, classesResult, attendanceResult] = await Promise.all([
                enhancedApi.getStudents(),
                enhancedApi.getClasses(),
                enhancedApi.getAttendance({ date: getTodayDateString() })
            ]);

            // Extract data from normalized responses
            const studentsData = studentsResult.success ? studentsResult.data : studentsResult;
            const classesData = classesResult.success ? classesResult.data : classesResult;
            const todayAttendance = attendanceResult.success ? attendanceResult.data : attendanceResult;

            // Calculate stats
            const totalStudents = Array.isArray(studentsData) ? studentsData.length : 0;
            const totalClasses = Array.isArray(classesData) ? classesData.length : 0;
            const presentToday = Array.isArray(todayAttendance) ? 
                todayAttendance.filter(att => att.status === 'present').length : 0;
            const absentToday = Array.isArray(todayAttendance) ? 
                todayAttendance.filter(att => att.status === 'absent').length : 0;

            setStats({
                totalStudents,
                totalClasses,
                presentToday,
                absentToday
            });

            // Get recent attendance with student names
            const attendanceWithNames = todayAttendance.map(att => {
                const student = studentsData.find(s => s.id === att.studentId);
                const classInfo = classesData.find(c => c.id === att.classId);
                return {
                    ...att,
                    studentName: student?.name || 'Unknown',
                    className: classInfo?.name || 'Unknown'
                };
            });

            setRecentAttendance(attendanceWithNames.slice(0, 10)); // Show last 10 records
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDownloadTodaysAttendance = async () => {
        try {
            const today = getTodayDateString();
            const result = await enhancedApi.get(`/attendance/export?date=${today}`);
            
            // It's a blob response
            const blob = new Blob([result.data], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `attendance-${today}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();

        } catch (error) {
            console.error('Failed to download attendance report:', error);
            // You might want to show an error to the user here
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

            {/* Tab Navigation */}
            <div className="bg-white border-b">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex space-x-8">
                        <button
                            onClick={() => setActiveTab('dashboard')}
                            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                                activeTab === 'dashboard'
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            <span>📊</span>
                            <span>Dashboard Overview</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('users')}
                            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                                activeTab === 'users'
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            <span>👥</span>
                            <span>User Management</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('students')}
                            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                                activeTab === 'students'
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            <span>🎓</span>
                            <span>Student Management</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('analytics')}
                            className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                                activeTab === 'analytics'
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            <span>📈</span>
                            <span>Analytics & Reports</span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {activeTab === 'dashboard' && (
                    <>
                        {isLoading ? (
                            <div className="text-center py-8">
                                <div className="text-lg text-gray-600">Loading dashboard...</div>
                            </div>
                        ) : (
                            <>
                                {/* Stats Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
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
                                                <dt className="text-sm font-medium text-gray-500 truncate">
                                                    Total Students
                                                </dt>
                                                <dd className="text-lg font-medium text-gray-900">
                                                    {stats.totalStudents}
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
                                            <div className="w-8 h-8 bg-indigo-500 rounded-md flex items-center justify-center">
                                                <span className="text-white text-sm font-bold">📚</span>
                                            </div>
                                        </div>
                                        <div className="ml-5 w-0 flex-1">
                                            <dl>
                                                <dt className="text-sm font-medium text-gray-500 truncate">
                                                    Total Classes
                                                </dt>
                                                <dd className="text-lg font-medium text-gray-900">
                                                    {stats.totalClasses}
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
                                            <div className="w-8 h-8 bg-green-500 rounded-md flex items-center justify-center">
                                                <span className="text-white text-sm font-bold">✓</span>
                                            </div>
                                        </div>
                                        <div className="ml-5 w-0 flex-1">
                                            <dl>
                                                <dt className="text-sm font-medium text-gray-500 truncate">
                                                    Present Today
                                                </dt>
                                                <dd className="text-lg font-medium text-gray-900">
                                                    {stats.presentToday}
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
                                                <dt className="text-sm font-medium text-gray-500 truncate">
                                                    Absent Today
                                                </dt>
                                                <dd className="text-lg font-medium text-gray-900">
                                                    {stats.absentToday}
                                                </dd>
                                            </dl>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Recent Attendance */}
                        <div className="bg-white shadow rounded-lg">
                            <div className="px-4 py-5 sm:p-6">
                                <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                                    Today's Attendance Records
                                </h3>
                                {recentAttendance.length > 0 ? (
                                    <div className="overflow-hidden">
                                        <table className="min-w-full divide-y divide-gray-200">
                                            <thead className="bg-gray-50">
                                                <tr>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                        Student
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                        Class
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                        Status
                                                    </th>
                                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                        Notes
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white divide-y divide-gray-200">
                                                {recentAttendance.map((record, index) => (
                                                    <tr key={index}>
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                            {record.studentName}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                            {record.className}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(record.status)}`}>
                                                                {record.status}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                            {record.notes || '-'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <p className="text-gray-500">No attendance records for today yet.</p>
                                )}
                            </div>
                        </div>
                            </>
                        )}
                    </>
                )}
                
                {activeTab === 'users' && (
                    <UserManagement />
                )}
                
                {activeTab === 'students' && (
                    <StudentManagement />
                )}
                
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