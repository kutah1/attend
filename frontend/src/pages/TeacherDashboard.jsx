import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { 
  Users, 
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  Bell,
  BookOpen,
  LogOut,
  GraduationCap
} from 'lucide-react';

const TeacherDashboard = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const todaysClasses = [
    { id: 1, name: 'Class 5A', subject: 'Mathematics', time: '9:00 AM - 10:00 AM', room: 'Room 101', students: 32 },
    { id: 2, name: 'Class 5B', subject: 'Mathematics', time: '11:00 AM - 12:00 PM', room: 'Room 102', students: 28 },
    { id: 3, name: 'Class 6A', subject: 'Mathematics', time: '2:00 PM - 3:00 PM', room: 'Room 101', students: 30 }
  ];

  const attendanceStats = [
    { title: 'Present Today', value: '87', icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50' },
    { title: 'Absent Today', value: '5', icon: XCircle, color: 'text-red-600', bg: 'bg-red-50' },
    { title: 'Excused Today', value: '3', icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50' },
    { title: 'Total Students', value: '95', icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' }
  ];

  const recentAttendance = [
    { class: 'Class 5A', date: 'Today', present: 30, absent: 2, excused: 0 },
    { class: 'Class 5B', date: 'Today', present: 26, absent: 1, excused: 1 },
    { class: 'Class 6A', date: 'Yesterday', present: 28, absent: 2, excused: 0 }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <GraduationCap className="h-5 w-5 text-white" />
              </div>
              <h1 className="ml-3 text-xl font-semibold text-gray-900">
                Teacher Portal
              </h1>
            </div>
            
            <div className="flex items-center space-x-4">
              <button className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors">
                <Bell className="h-5 w-5" />
              </button>
              
              <div className="flex items-center space-x-3">
                <img
                  src={user?.avatar || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=40&h=40&fit=crop&crop=face'}
                  alt={user?.name}
                  className="h-8 w-8 rounded-full"
                />
                <div className="hidden md:block">
                  <p className="text-sm font-medium text-gray-900">{user?.name}</p>
                  <p className="text-xs text-gray-500 capitalize">{user?.role}</p>
                </div>
              </div>
              
              <button
                onClick={handleLogout}
                className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900">
            Good morning, {user?.name?.split(' ')[1]}!
          </h2>
          <p className="text-gray-600 mt-1">
            Ready to take attendance for your classes today?
          </p>
        </div>

        {/* Attendance Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {attendanceStats.map((stat, index) => (
            <div key={index} className="bg-white rounded-xl shadow-soft p-6 border border-gray-200">
              <div className="flex items-center">
                <div className={`${stat.bg} p-3 rounded-lg`}>
                  <stat.icon className={`h-6 w-6 ${stat.color}`} />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                  <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Today's Classes */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Today's Classes</h3>
                <Calendar className="h-5 w-5 text-gray-600" />
              </div>
              <div className="space-y-4">
                {todaysClasses.map((classItem) => (
                  <div key={classItem.id} className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                          <BookOpen className="h-5 w-5 text-blue-600" />
                        </div>
                        <div className="ml-3">
                          <h4 className="text-sm font-medium text-gray-900">{classItem.name}</h4>
                          <p className="text-xs text-gray-500">{classItem.subject}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">{classItem.time}</p>
                        <p className="text-xs text-gray-500">{classItem.room} • {classItem.students} students</p>
                      </div>
                    </div>
                    <div className="mt-3">
                      <button className="w-full bg-blue-600 text-white text-sm font-medium py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors">
                        Mark Attendance
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Actions & Recent Attendance */}
          <div className="lg:col-span-1 space-y-6">
            {/* Quick Actions */}
            <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <button className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <CheckCircle className="h-5 w-5 text-green-600 mr-3" />
                  <span className="text-sm font-medium">Mark Attendance</span>
                </button>
                <button className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <Calendar className="h-5 w-5 text-blue-600 mr-3" />
                  <span className="text-sm font-medium">View Calendar</span>
                </button>
                <button className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <Users className="h-5 w-5 text-purple-600 mr-3" />
                  <span className="text-sm font-medium">My Students</span>
                </button>
              </div>
            </div>

            {/* Recent Attendance */}
            <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Attendance</h3>
              <div className="space-y-3">
                {recentAttendance.map((record, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{record.class}</p>
                        <p className="text-xs text-gray-500">{record.date}</p>
                      </div>
                      <div className="text-right">
                        <div className="flex space-x-2 text-xs">
                          <span className="text-green-600">{record.present}P</span>
                          <span className="text-red-600">{record.absent}A</span>
                          <span className="text-orange-600">{record.excused}E</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Next Class Alert */}
        <div className="mt-8">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
            <div className="flex items-center">
              <Clock className="h-8 w-8 text-blue-600 mr-4" />
              <div>
                <h3 className="text-lg font-semibold text-blue-900">Next Class in 30 minutes</h3>
                <p className="text-blue-700">Class 5A - Mathematics - Room 101</p>
                <p className="text-sm text-blue-600 mt-1">Don't forget to mark attendance!</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TeacherDashboard;