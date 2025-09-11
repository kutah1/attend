import React, { useState } from 'react';
import { 
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
    PieChart, Pie, Cell, LineChart, Line
} from 'recharts';
import { FiUsers, FiUserCheck, FiUserX, FiClock, FiTrendingUp, FiTrendingDown, FiCalendar } from 'react-icons/fi';
import { FaChalkboardTeacher, FaGraduationCap } from "react-icons/fa";

// Professional Color Palette
const COLORS = {
    Present: '#4CAF50',  // Green
    Absent: '#F44336',   // Red  
    Late: '#FF9800',     // Orange
    Excused: '#607D8B',  // Gray
    Primary: '#2196F3',  // Blue
    Secondary: '#9C27B0' // Purple
};

// CHART COLORS ARRAY
const CHART_COLORS = ['#2196F3', '#4CAF50', '#FF9800', '#F44336', '#9C27B0', '#00BCD4'];

// Hardcoded Demo Data
const dailyTrends = [
    { day: 'Mon', Present: 142, Absent: 8, Late: 3, date: '2025-09-06' },
    { day: 'Tue', Present: 146, Absent: 5, Late: 2, date: '2025-09-07' },
    { day: 'Wed', Present: 138, Absent: 12, Late: 3, date: '2025-09-08' },
    { day: 'Thu', Present: 149, Absent: 3, Late: 1, date: '2025-09-09' },
    { day: 'Fri', Present: 134, Absent: 15, Late: 4, date: '2025-09-10' }
];

const sessionComparison = [
    { 
        name: 'Morning Session', 
        totalRecords: 580,
        attendanceRate: 92.4,
        present: 536,
        absent: 32,
        late: 12,
        value: 580
    },
    { 
        name: 'Afternoon Session', 
        totalRecords: 445,
        attendanceRate: 89.7,
        present: 399,
        absent: 38,
        late: 8,
        value: 445
    },
    { 
        name: 'Evening Session', 
        totalRecords: 156,
        attendanceRate: 87.2,
        present: 136,
        absent: 15,
        late: 5,
        value: 156
    }
];

const classPerformance = [
    { className: 'Math 101', grade: '9', studentCount: 30, attendanceRate: 96.3, present: 29 },
    { className: 'Physics 101', grade: '9', studentCount: 28, attendanceRate: 92.8, present: 26 },
    { className: 'English 101', grade: '9', studentCount: 32, attendanceRate: 87.5, present: 28 },
    { className: 'History 202', grade: '10', studentCount: 25, attendanceRate: 88.0, present: 22 },
    { className: 'Geography 202', grade: '10', studentCount: 27, attendanceRate: 92.6, present: 25 },
    { className: 'Chemistry 301', grade: '11', studentCount: 22, attendanceRate: 95.4, present: 21 }
];

const studentInsights = [
    { name: 'Sarah Chen', rate: 100, present: 45, absent: 0, late: 0 },
    { name: 'Michael Rodriguez', rate: 98.9, present: 44, absent: 0, late: 1 },
    { name: 'Emma Thompson', rate: 97.8, present: 44, absent: 1, late: 0 },
    { name: 'James Wilson', rate: 95.6, present: 43, absent: 2, late: 0 },
    { name: 'Lisa Zhang', rate: 93.3, present: 42, absent: 3, late: 0 }
];

const weeklyTrends = dailyTrends.map(day => ({
    day: day.day,
    Present: day.Present,
    Absent: day.Absent,
    Late: day.Late,
    Excused: Math.floor(Math.random() * 3) + 1
}));

const overallAttendanceData = [
    { name: 'Present', value: 709 },
    { name: 'Absent', value: 58 },
    { name: 'Late', value: 13 },
    { name: 'Excused', value: 7 }
];

const overallStats = {
    totalAttendance: 787,
    attendanceRate: 93.5,
    mostActiveSession: 'Morning Session',
    trendDirection: 'up',
    trendValue: '2.3%',
    totalStudents: 150,
    avgDailyAttendance: 142
};

// Reusable Components
const StatCard = ({ icon, title, value, rate, color, trend }) => (
    <div className="bg-white p-6 rounded-lg shadow-md flex items-center space-x-4 hover:shadow-lg transition-shadow">
        <div className={`p-3 rounded-full`} style={{ backgroundColor: color ? `${color}20` : '#E3F2FD' }}>
            {icon}
        </div>
        <div className="flex-1">
            <p className="text-sm text-gray-500">{title}</p>
            <p className="text-2xl font-bold text-gray-800">{value}</p>
            {rate && <p className="text-xs text-gray-500">{rate}</p>}
            {trend && (
                <div className="flex items-center mt-1">
                    {trend.direction === 'up' && <FiTrendingUp className="w-3 h-3 text-green-500 mr-1" />}
                    {trend.direction === 'down' && <FiTrendingDown className="w-3 h-3 text-red-500 mr-1" />}
                    <span className={`text-xs font-medium ${
                        trend.direction === 'up' ? 'text-green-600' : 'text-red-600'
                    }`}>
                        {trend.value}
                    </span>
                </div>
            )}
        </div>
    </div>
);

const SimplifiedAnalyticsDashboard = () => {
    const [timeframe, setTimeframe] = useState('week');
    const [selectedClass, setSelectedClass] = useState('all');

    // Today's date for display purposes
    const today = new Date('2025-09-10'); // Fixed date for consistency
    const formattedDate = new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    }).format(today);

    return (
        <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
            {/* Header Section with Controls */}
            <header className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800">Analytics Dashboard</h1>
                    <p className="text-md text-gray-500 flex items-center">
                        <FiCalendar className="mr-2" /> {formattedDate}
                    </p>
                </div>
                
                {/* Controls */}
                <div className="flex mt-4 sm:mt-0 space-x-4">
                    <select 
                        value={timeframe}
                        onChange={(e) => setTimeframe(e.target.value)}
                        className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="week">This Week</option>
                        <option value="month">This Month</option>
                        <option value="custom">Custom Range</option>
                    </select>
                    
                    <select 
                        value={selectedClass}
                        onChange={(e) => setSelectedClass(e.target.value)}
                        className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="all">All Classes</option>
                        <option value="101">Math 101</option>
                        <option value="102">Physics 101</option>
                        <option value="103">English 101</option>
                        <option value="201">History 202</option>
                        <option value="202">Geography 202</option>
                        <option value="301">Chemistry 301</option>
                    </select>
                </div>
            </header>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-8">
                <StatCard 
                    icon={<FaChalkboardTeacher className="w-6 h-6 text-indigo-500" />} 
                    title="Total Classes" 
                    value={classPerformance.length}
                    color="#6366F1"
                />
                <StatCard 
                    icon={<FiUsers className="w-6 h-6 text-blue-500" />} 
                    title="Total Students" 
                    value={overallStats.totalStudents}
                    color={COLORS.Primary}
                />
                <StatCard 
                    icon={<FiUserCheck className="w-6 h-6 text-green-500" />} 
                    title="Present Today" 
                    value={overallStats.avgDailyAttendance}
                    rate="Daily Average"
                    color={COLORS.Present}
                />
                <StatCard 
                    icon={<FiUserX className="w-6 h-6 text-red-500" />} 
                    title="Absent Today" 
                    value={Math.round(overallStats.totalStudents * 0.08)}
                    rate="8% of total"
                    color={COLORS.Absent}
                />
                <StatCard 
                    icon={<FiClock className="w-6 h-6 text-orange-500" />} 
                    title="Late Today" 
                    value={Math.round(overallStats.totalStudents * 0.03)}
                    rate="3% of total"
                    color={COLORS.Late}
                />
                <StatCard 
                    icon={<FiTrendingUp className="w-6 h-6 text-purple-500" />} 
                    title="Attendance Rate" 
                    value={`${overallStats.attendanceRate}%`}
                    trend={{ direction: 'up', value: overallStats.trendValue }}
                    color={COLORS.Secondary}
                />
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                {/* Weekly Attendance Trends */}
                <div className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow">
                    <h2 className="text-xl font-semibold text-gray-700 mb-4 flex items-center">
                        <FiCalendar className="w-5 h-5 mr-2 text-blue-500" />
                        Weekly Attendance Trends
                    </h2>
                    <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={weeklyTrends} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="day" tick={{ fill: '#6B7280' }} />
                            <YAxis tick={{ fill: '#6B7280' }} />
                            <Tooltip
                                cursor={{ fill: 'rgba(243, 244, 246, 0.5)' }}
                                contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '0.5rem' }}
                            />
                            <Legend iconType="circle" />
                            <Bar 
                                dataKey="Present" 
                                fill={COLORS.Present} 
                                name="Present" 
                                radius={[4, 4, 0, 0]} 
                            />
                            <Bar 
                                dataKey="Absent" 
                                fill={COLORS.Absent} 
                                name="Absent" 
                                radius={[4, 4, 0, 0]} 
                            />
                            <Bar 
                                dataKey="Late" 
                                fill={COLORS.Late} 
                                name="Late" 
                                radius={[4, 4, 0, 0]} 
                            />
                            <Bar 
                                dataKey="Excused" 
                                fill={COLORS.Excused} 
                                name="Excused" 
                                radius={[4, 4, 0, 0]} 
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                {/* Overall Attendance Distribution - Pie Chart */}
                <div className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow">
                    <h2 className="text-xl font-semibold text-gray-700 mb-4 flex items-center">
                        <FiUsers className="w-5 h-5 mr-2 text-green-500" />
                        Overall Attendance
                    </h2>
                    <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                            <Pie
                                data={overallAttendanceData}
                                cx="50%"
                                cy="50%"
                                labelLine={false}
                                outerRadius={100}
                                fill="#8884d8"
                                dataKey="value"
                            >
                                {overallAttendanceData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[entry.name]} />
                                ))}
                            </Pie>
                            <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderRadius: '0.5rem' }} />
                            <Legend iconType="circle" />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Session Comparison & Class Performance */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                {/* Session Comparison */}
                <div className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow">
                    <h2 className="text-xl font-semibold text-gray-700 mb-4 flex items-center">
                        <FiCalendar className="w-5 h-5 mr-2 text-blue-500" />
                        Session Comparison
                    </h2>
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Session
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Records
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Rate
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Present
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Absent
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {sessionComparison.map((session, index) => (
                                    <tr key={index}>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                            {session.name}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {session.totalRecords}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {session.attendanceRate}%
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600">
                                            {session.present}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600">
                                            {session.absent}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Class Performance */}
                <div className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow">
                    <h2 className="text-xl font-semibold text-gray-700 mb-4 flex items-center">
                        <FaGraduationCap className="w-5 h-5 mr-2 text-indigo-500" />
                        Class Performance
                    </h2>
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Class
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Grade
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Students
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Rate
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Present
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {classPerformance.map((cls, index) => (
                                    <tr key={index}>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                            {cls.className}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {cls.grade}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {cls.studentCount}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                            {cls.attendanceRate}%
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600">
                                            {cls.present}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Student Insights */}
            <div className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow mb-8">
                <h2 className="text-xl font-semibold text-gray-700 mb-4 flex items-center">
                    <FaGraduationCap className="w-5 h-5 mr-2 text-blue-500" />
                    Top Performing Students
                </h2>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Student
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Attendance Rate
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Present
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Absent
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Late
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {studentInsights.map((student, index) => (
                                <tr key={index}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        {student.name}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                        {Math.round(student.rate)}%
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600">
                                        {student.present}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600">
                                        {student.absent}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-yellow-600">
                                        {student.late}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default SimplifiedAnalyticsDashboard;
