import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { FiUsers, FiUserCheck, FiUserX, FiClock, FiTrendingUp } from 'react-icons/fi';
import { FaChalkboardTeacher } from "react-icons/fa";

// --- Hardcoded Data ---
const weeklyData = [
  { day: 'Mon', Present: 28, Absent: 2, Excused: 1 },
  { day: 'Tue', Present: 29, Absent: 1, Excused: 1 },
  { day: 'Wed', Present: 27, Absent: 3, Excused: 1 },
  { day: 'Thu', Present: 30, Absent: 0, Excused: 1 },
  { day: 'Fri', Present: 25, Absent: 4, Excused: 2 },
];

const overallAttendanceData = [
  { name: 'Present', value: 139 },
  { name: 'Absent', value: 10 },
  { name: 'Late', value: 5 },
  { name: 'Excused', value: 6 },
];

const classAttendanceData = [
    { name: 'Math 101', present: 95, absent: 5 },
    { name: 'Physics 101', present: 92, absent: 8 },
    { name: 'History 202', present: 88, absent: 12 },
    { name: 'Art & Craft', present: 98, absent: 2 },
];


  const COLORS = {
    Present: '#4CAF50',
    Absent: '#F44336',
    Late: '#FF9800',
    Excused: '#607D8B'
  };

  // --- Components ---

  const StatCard = ({ icon, title, value, rate, color }) => (
    <div className="bg-white p-6 rounded-lg shadow-md flex items-center space-x-4">
    <div className={`p-3 rounded-full`} style={{ backgroundColor: color ? `${color}20` : '#E0E7FF' }}>
      {icon}
    </div>
    <div>
      <p className="text-sm text-gray-500">{title}</p>
      <p className="text-2xl font-bold text-gray-800">{value}</p>
      {rate && <p className="text-xs text-gray-500">{rate}</p>}
    </div>
  </div>
);

const Reports = () => {
  const today = new Date('2025-09-09T10:00:00'); // Fixed date for consistency
  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(today);

  const totalStudents = 150;
  const presentToday = 139;
  const absentToday = 10;
  const lateToday = 5;
  const attendanceRate = useMemo(() => ((presentToday / totalStudents) * 100).toFixed(1), [presentToday, totalStudents]);


  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800">Welcome back, Headmaster!</h1>
        <p className="text-md text-gray-500">{formattedDate}</p>
      </header>

      {/* --- Stats Grid --- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-8">
        <StatCard icon={<FaChalkboardTeacher className="w-6 h-6 text-indigo-500" />} title="Total Classes" value="12" />
        <StatCard icon={<FiUsers className="w-6 h-6 text-blue-500" />} title="Total Students" value={totalStudents} />
        <StatCard icon={<FiUserCheck className="w-6 h-6 text-green-500" />} title="Present Today" value={presentToday} />
        <StatCard icon={<FiUserX className="w-6 h-6 text-red-500" />} title="Absent Today" value={absentToday} />
        <StatCard icon={<FiClock className="w-6 h-6 text-orange-500" />} title="Late Today" value={lateToday} />
        <StatCard icon={<FiTrendingUp className="w-6 h-6 text-purple-500" />} title="Attendance Rate" value={`${attendanceRate}%`} />
      </div>

      {/* --- Charts Grid --- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Weekly Attendance Trends */}
        <div className="lg:col-span-2 bg-white p-6 rounded-lg shadow-md">
          <h2 className="text-xl font-semibold text-gray-700 mb-4">Weekly Attendance Trends</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={weeklyData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#6B7280' }} />
              <YAxis tick={{ fill: '#6B7280' }} />
              <Tooltip
                cursor={{ fill: 'rgba(243, 244, 246, 0.5)' }}
                contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '0.5rem' }}
              />
              <Legend iconType="circle" />
              <Bar dataKey="Present" fill={COLORS.Present} name="Present" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Absent" fill={COLORS.Absent} name="Absent" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Excused" fill={COLORS.Excused} name="Excused" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Overall Attendance */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h2 className="text-xl font-semibold text-gray-700 mb-4">Overall Attendance</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={overallAttendanceData}
                cx="50%"
                cy="50%"
                labelLine={false}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
                nameKey="name"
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

          {/* Attendance by Class */}
          <div className="lg:col-span-3 bg-white p-6 rounded-lg shadow-md">
              <h2 className="text-xl font-semibold text-gray-700 mb-4">Attendance by Class</h2>
              <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={classAttendanceData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" tick={{ fill: '#6B7280' }} />
                      <YAxis type="category" dataKey="name" tick={{ fill: '#6B7280' }} width={80} />
                      <Tooltip
                          cursor={{ fill: 'rgba(243, 244, 246, 0.5)' }}
                        contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '0.5rem' }}
                    />
                    <Legend iconType="circle" />
                    <Bar dataKey="present" stackId="a" fill={COLORS.Present} name="Present" />
                    <Bar dataKey="absent" stackId="a" fill={COLORS.Absent} name="Absent" radius={[0, 4, 4, 0]} />
                </BarChart>
            </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default Reports;