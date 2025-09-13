import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { 
  Users, 
  UserCheck, 
  GraduationCap, 
  Calendar,
  TrendingUp,
  Clock,
  Bell,
  Settings,
  LogOut
} from 'lucide-react';

const HeadteacherDashboard = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const stats = [
    { title: 'Total Students', value: '1,247', icon: Users, color: 'bg-blue-500' },
    { title: 'Total Teachers', value: '48', icon: UserCheck, color: 'bg-green-500' },
    { title: 'Total Classes', value: '24', icon: GraduationCap, color: 'bg-purple-500' },
    { title: 'Today\'s Attendance', value: '94.5%', icon: TrendingUp, color: 'bg-orange-500' }
  ];

  const recentActivities = [
    { id: 1, action: 'New student enrollment', time: '2 minutes ago', type: 'student' },
    { id: 2, action: 'Attendance marked for Class 5A', time: '15 minutes ago', type: 'attendance' },
    { id: 3, action: 'Teacher profile updated', time: '1 hour ago', type: 'teacher' },
    { id: 4, action: 'Monthly report generated', time: '2 hours ago', type: 'report' }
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
                Attendance Management
              </h1>
            </div>
            
            <div className="flex items-center space-x-4">
              <button className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors">
                <Bell className="h-5 w-5" />
              </button>
              
              <div className="flex items-center space-x-3">
                <img
                  src={user?.avatar || 'https://images.unsplash.com/photo-1494790108755-2616b2e1b1b7?w=40&h=40&fit=crop&crop=face'}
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
            Welcome back, {user?.name?.split(' ')[0]}!
          </h2>
          <p className="text-gray-600 mt-1">
            Here's what's happening at your school today.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, index) => (
            <div key={index} className="bg-white rounded-xl shadow-soft p-6 border border-gray-200">
              <div className="flex items-center">
                <div className={`${stat.color} p-3 rounded-lg`}>
                  <stat.icon className="h-6 w-6 text-white" />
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
          {/* Quick Actions */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <button className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <Users className="h-5 w-5 text-blue-600 mr-3" />
                  <span className="text-sm font-medium">Manage Students</span>
                </button>
                <button className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <UserCheck className="h-5 w-5 text-green-600 mr-3" />
                  <span className="text-sm font-medium">Manage Teachers</span>
                </button>
                <button className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <Calendar className="h-5 w-5 text-purple-600 mr-3" />
                  <span className="text-sm font-medium">View Attendance Reports</span>
                </button>
                <button className="w-full flex items-center p-3 text-left border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <Settings className="h-5 w-5 text-gray-600 mr-3" />
                  <span className="text-sm font-medium">System Settings</span>
                </button>
              </div>
            </div>
          </div>

          {/* Recent Activities */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activities</h3>
              <div className="space-y-4">
                {recentActivities.map((activity) => (
                  <div key={activity.id} className="flex items-center p-3 bg-gray-50 rounded-lg">
                    <div className="flex-shrink-0">
                      <Clock className="h-5 w-5 text-gray-600" />
                    </div>
                    <div className="ml-3 flex-1">
                      <p className="text-sm font-medium text-gray-900">{activity.action}</p>
                      <p className="text-xs text-gray-500">{activity.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Today's Schedule Preview */}
        <div className="mt-8">
          <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Today's Schedule Overview</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-blue-50 rounded-lg">
                <h4 className="font-medium text-blue-900">Morning Session</h4>
                <p className="text-sm text-blue-700">8:00 AM - 12:00 PM</p>
                <p className="text-xs text-blue-600 mt-1">15 classes scheduled</p>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <h4 className="font-medium text-green-900">Afternoon Session</h4>
                <p className="text-sm text-green-700">1:00 PM - 5:00 PM</p>
                <p className="text-xs text-green-600 mt-1">12 classes scheduled</p>
              </div>
              <div className="p-4 bg-orange-50 rounded-lg">
                <h4 className="font-medium text-orange-900">Evening Activities</h4>
                <p className="text-sm text-orange-700">5:30 PM - 7:00 PM</p>
                <p className="text-xs text-orange-600 mt-1">3 activities planned</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default HeadteacherDashboard;