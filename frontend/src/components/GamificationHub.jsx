
import React, { useState, useEffect } from 'react';
import { 
  Trophy, Crown, Medal, Calendar, BarChart3, ChevronRight, Users, ArrowUp, 
  ArrowDown, Minus, TrendingUp, RefreshCw, Award, Star
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import gamificationService from '../services/gamificationService';
import classService from '../services/classService';
import { useAuthStore } from '../store/authStore';
import { toast } from 'sonner';

// Class Attendance Chart Component
const ClassAttendanceChart = ({ classData }) => {
  if (!classData || !classData.daily_data) {
    return (
      <div className="flex items-center justify-center h-40">
        <p className="text-gray-500">No chart data available</p>
      </div>
    );
  }

  // Get the last 10 days of data for display
  const chartData = classData.daily_data.slice(-10);
  
  // Find max value for scaling
  const maxValue = Math.max(...chartData.map(d => d.attendance_rate));
  
  return (
    <div className="mt-4">
      <div className="flex flex-col space-y-2">
        <div className="flex justify-between text-xs text-gray-500">
          <span>Last 10 days</span>
          <span>{maxValue}%</span>
        </div>
        
        <div className="flex items-end h-32 space-x-2">
          {chartData.map((day, i) => (
            <div key={i} className="flex flex-col items-center flex-1">
              <div 
                className="w-full bg-blue-500 rounded-sm hover:bg-blue-600 transition-all cursor-pointer"
                style={{ 
                  height: `${(day.attendance_rate / Math.max(maxValue, 100)) * 100}%`,
                  minHeight: '4px'
                }}
                title={`${day.date}: ${day.attendance_rate}%`}
              ></div>
              <span className="text-xs mt-1 text-gray-500">
                {new Date(day.date).getDate()}
              </span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="mt-4">
        <div className="flex justify-between items-center">
          <div className="flex space-x-4">
            {classData.trends.attendance_rate && (
              <div className="flex items-center">
                {classData.trends.attendance_rate.trend === 'up' ? (
                  <ArrowUp className="h-4 w-4 text-green-500 mr-1" />
                ) : classData.trends.attendance_rate.trend === 'down' ? (
                  <ArrowDown className="h-4 w-4 text-red-500 mr-1" />
                ) : (
                  <Minus className="h-4 w-4 text-gray-500 mr-1" />
                )}
                <span className="text-sm">
                  {classData.trends.attendance_rate.value}%
                </span>
              </div>
            )}
          </div>
          <span className="text-xs text-gray-500">
            {classData.period === 'month' ? 'Monthly' : 'Weekly'} Average
          </span>
        </div>
      </div>
    </div>
  );
};

// Achievement Card Component
const AchievementCard = ({ title, icon, progress, maxProgress, description, achieved }) => {
  const Icon = icon;
  const progressPercent = Math.min(100, (progress / maxProgress) * 100);
  
  return (
    <div className={`border rounded-lg p-4 ${achieved ? 'bg-blue-50 border-blue-200' : 'bg-white'}`}>
      <div className="flex items-center mb-2">
        <div className={`p-2 rounded-full ${achieved ? 'bg-blue-500 text-white' : 'bg-gray-100'}`}>
          <Icon className="h-5 w-5" />
        </div>
        <h3 className="ml-3 font-medium">{title}</h3>
        {achieved && (
          <Badge className="ml-auto bg-blue-500">
            Achieved
          </Badge>
        )}
      </div>
      
      <p className="text-sm text-gray-600 mb-3">{description}</p>
      
      <div className="w-full bg-gray-200 rounded-full h-2 mb-1">
        <div 
          className={`h-2 rounded-full ${achieved ? 'bg-blue-500' : 'bg-gray-400'}`} 
          style={{ width: `${progressPercent}%` }}
        ></div>
      </div>
      
      <div className="flex justify-between text-xs text-gray-500">
        <span>{progress}</span>
        <span>{maxProgress}</span>
      </div>
    </div>
  );
};

const GamificationHub = () => {
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [classCharts, setClassCharts] = useState({});
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState('month');
  const [loading, setLoading] = useState(true);
  const [chartsLoading, setChartsLoading] = useState(false);
  const { user } = useAuthStore();

  useEffect(() => {
    if (user?.school_id) {
      fetchLeaderboard();
      fetchClasses();
    }
  }, [user]);

  useEffect(() => {
    if (selectedClassId) {
      fetchClassCharts(selectedClassId, selectedPeriod);
    }
  }, [selectedClassId, selectedPeriod]);

  const fetchLeaderboard = async () => {
    try {
      setLoading(true);
      const response = await gamificationService.getTeacherLeaderboard(user.school_id);
      setLeaderboardData(response.leaderboard || []);
    } catch (err) {
      console.error('Error fetching leaderboard:', err);
      toast.error('Failed to load leaderboard: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  const fetchClasses = async () => {
    try {
      const classesData = await classService.getClassesBySchool(user.school_id);
      setClasses(classesData);
      if (classesData.length > 0) {
        setSelectedClassId(classesData[0].id);
      }
    } catch (err) {
      console.error('Error fetching classes:', err);
      toast.error('Failed to load classes: ' + (err.response?.data?.error || err.message));
    }
  };

  const fetchClassCharts = async (classId, period) => {
    try {
      setChartsLoading(true);
      const chartsData = await gamificationService.getClassCharts(classId, period);
      setClassCharts(prev => ({
        ...prev,
        [classId]: chartsData
      }));
    } catch (err) {
      console.error('Error fetching class charts:', err);
      toast.error('Failed to load class charts: ' + (err.response?.data?.error || err.message));
    } finally {
      setChartsLoading(false);
    }
  };

  // Determine user's rank in leaderboard
  const getUserRank = () => {
    if (!user || !leaderboardData.length) return null;
    
    const userIndex = leaderboardData.findIndex(teacher => teacher.teacher_code === user.teacher_code);
    return userIndex !== -1 ? userIndex + 1 : null;
  };

  const userRank = getUserRank();

  const mockAchievements = [
    { 
      id: 1,
      title: 'Attendance Master',
      icon: Calendar,
      progress: 245,
      maxProgress: 500,
      description: 'Record attendance for 500 student days',
      achieved: false
    },
    { 
      id: 2,
      title: 'Perfect Week',
      icon: Award,
      progress: 1,
      maxProgress: 1,
      description: '100% attendance for all your classes in a week',
      achieved: true
    },
    { 
      id: 3,
      title: 'Consistent Teacher',
      icon: RefreshCw,
      progress: 10,
      maxProgress: 30,
      description: 'Submit attendance records for 30 days in a row',
      achieved: false
    },
    { 
      id: 4,
      title: 'Report Expert',
      icon: BarChart3,
      progress: 5,
      maxProgress: 5,
      description: 'Generate 5 different attendance reports',
      achieved: true
    }
  ];

  const renderLeaderboard = () => {
    if (loading) {
      return (
        <div className="flex justify-center items-center py-10">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      );
    }

    if (leaderboardData.length === 0) {
      return (
        <div className="py-10 text-center">
          <Trophy className="h-16 w-16 mx-auto text-gray-300" />
          <p className="mt-4 text-gray-500">No leaderboard data available yet.</p>
          <p className="text-sm text-gray-400 mt-2">Start marking attendance to appear on the leaderboard!</p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Top 3 Podium */}
        <div className="flex justify-center items-end h-44 mb-8">
          {leaderboardData.slice(0, 3).map((teacher, idx) => {
            // Determine podium heights and styles
            const heights = ['h-28', 'h-36', 'h-20'];
            const positions = ['order-2', 'order-1', 'order-3'];
            const colors = ['bg-gray-100 border-gray-200', 'bg-blue-100 border-blue-300', 'bg-orange-50 border-orange-200'];
            const icons = [<Medal className="h-6 w-6 text-gray-500" />, <Crown className="h-6 w-6 text-yellow-500" />, <Medal className="h-6 w-6 text-orange-400" />];
            
            return (
              <div key={teacher.teacher_code} className={`${positions[idx]} px-2 flex-1 flex flex-col items-center`}>
                <div className="mb-2 w-16 h-16 rounded-full bg-white border-2 border-gray-200 flex items-center justify-center shadow-md overflow-hidden">
                  <div className="flex flex-col items-center">
                    {icons[idx]}
                    <span className="text-xs font-semibold mt-1">{idx === 0 ? '2nd' : idx === 1 ? '1st' : '3rd'}</span>
                  </div>
                </div>
                <div className={`w-full ${heights[idx]} ${colors[idx]} rounded-t-lg border flex flex-col items-center justify-end p-3`}>
                  <p className="font-bold truncate max-w-full">{teacher.teacher_code}</p>
                  <p className="text-sm">{teacher.stats.total_records} records</p>
                </div>
              </div>
            );
          })}
        </div>
        
        {/* Remaining Leaderboard */}
        <div className="space-y-2">
          {leaderboardData.slice(3).map((teacher, idx) => (
            <div 
              key={teacher.teacher_code} 
              className={`flex items-center justify-between p-3 rounded-lg border ${
                teacher.teacher_code === user?.teacher_code ? 'bg-blue-50 border-blue-200' : 'bg-white'
              }`}
            >
              <div className="flex items-center">
                <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center font-medium">
                  {idx + 4}
                </div>
                <div className="ml-3">
                  <p className="font-medium">{teacher.teacher_code}</p>
                  <p className="text-xs text-gray-500">{teacher.role}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold">{teacher.stats.total_records} records</p>
                <p className="text-xs text-gray-500">
                  {teacher.stats.streak > 0 ? (
                    <span className="flex items-center text-green-600">
                      <RefreshCw className="h-3 w-3 mr-1" />
                      {teacher.stats.streak} day streak
                    </span>
                  ) : 'No current streak'}
                </p>
              </div>
            </div>
          ))}
        </div>
        
        {/* User's Rank Card */}
        {userRank && (
          <Card className="mt-6 bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="bg-blue-600 text-white rounded-full w-10 h-10 flex items-center justify-center">
                    {userRank <= 3 ? (
                      userRank === 1 ? <Crown className="h-5 w-5" /> :
                      <Medal className="h-5 w-5" />
                    ) : userRank}
                  </div>
                  <div className="ml-3">
                    <p className="text-sm">Your Ranking</p>
                    <p className="font-bold text-blue-800">{userRank === 1 ? '1st' : userRank === 2 ? '2nd' : userRank === 3 ? '3rd' : `${userRank}th`} Place</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="border-blue-300" onClick={fetchLeaderboard}>
                  <RefreshCw className="h-4 w-4 mr-1" />
                  Refresh
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Achievements & Gamification</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Teacher Leaderboard */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Trophy className="h-5 w-5 mr-2 text-yellow-500" />
                Teacher Leaderboard
              </CardTitle>
              <CardDescription>
                Top teachers by attendance records submitted
              </CardDescription>
            </CardHeader>
            <CardContent>
              {renderLeaderboard()}
            </CardContent>
          </Card>
        </div>
        
        {/* Class Attendance Charts */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <BarChart3 className="h-5 w-5 mr-2 text-blue-500" />
                Class Attendance Charts
              </CardTitle>
              <div className="flex justify-between items-center mt-2">
                <select 
                  className="border rounded-md p-2 text-sm" 
                  value={selectedClassId || ''}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  disabled={classes.length === 0}
                >
                  {classes.length === 0 && (
                    <option value="">No classes available</option>
                  )}
                  {classes.map(cls => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
                
                <div className="flex border rounded-md overflow-hidden">
                  <button 
                    className={`px-3 py-1.5 text-sm ${selectedPeriod === 'week' ? 'bg-blue-100 font-medium' : 'bg-white'}`}
                    onClick={() => setSelectedPeriod('week')}
                  >
                    Week
                  </button>
                  <button 
                    className={`px-3 py-1.5 text-sm ${selectedPeriod === 'month' ? 'bg-blue-100 font-medium' : 'bg-white'}`}
                    onClick={() => setSelectedPeriod('month')}
                  >
                    Month
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {chartsLoading ? (
                <div className="flex justify-center items-center py-10">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
                </div>
              ) : selectedClassId && classCharts[selectedClassId] ? (
                <ClassAttendanceChart classData={classCharts[selectedClassId]} />
              ) : (
                <div className="py-10 text-center">
                  <BarChart3 className="h-16 w-16 mx-auto text-gray-300" />
                  <p className="mt-4 text-gray-500">No chart data available.</p>
                  <p className="text-sm text-gray-400 mt-2">Select a class to view attendance charts.</p>
                </div>
              )}
              
              {selectedClassId && classCharts[selectedClassId] && (
                <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                    <p className="text-sm text-green-800">Present Rate</p>
                    <div className="flex items-center mt-1">
                      <p className="text-2xl font-bold text-green-700">
                        {classCharts[selectedClassId]?.trends?.present_rate?.value || '0.00'}%
                      </p>
                      {classCharts[selectedClassId]?.trends?.present_rate?.trend === 'up' && (
                        <ArrowUp className="h-5 w-5 text-green-600 ml-2" />
                      )}
                    </div>
                  </div>
                  
                  <div className="p-4 bg-red-50 rounded-lg border border-red-200">
                    <p className="text-sm text-red-800">Absent Rate</p>
                    <div className="flex items-center mt-1">
                      <p className="text-2xl font-bold text-red-700">
                        {classCharts[selectedClassId]?.trends?.absent_rate?.value || '0.00'}%
                      </p>
                      {classCharts[selectedClassId]?.trends?.absent_rate?.trend === 'down' && (
                        <ArrowDown className="h-5 w-5 text-green-600 ml-2" />
                      )}
                    </div>
                  </div>
                  
                  <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <p className="text-sm text-blue-800">Total Attendance</p>
                    <div className="flex items-center mt-1">
                      <p className="text-2xl font-bold text-blue-700">
                        {classCharts[selectedClassId]?.trends?.attendance_rate?.value || '0.00'}%
                      </p>
                      {classCharts[selectedClassId]?.trends?.attendance_rate?.trend === 'up' && (
                        <TrendingUp className="h-5 w-5 text-blue-600 ml-2" />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          
          {/* Teacher Achievements */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Star className="h-5 w-5 mr-2 text-yellow-500" />
                Your Achievements
              </CardTitle>
              <CardDescription>
                Track your progress and unlock badges
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mockAchievements.map(achievement => (
                  <AchievementCard 
                    key={achievement.id} 
                    {...achievement}
                  />
                ))}
              </div>
              
              <div className="mt-6 text-center">
                <Button className="w-full sm:w-auto">
                  View All Achievements
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default GamificationHub;
