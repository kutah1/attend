import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import classService from '../services/classService';
import { Calendar, BookOpen, BarChart3, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import ClassGamificationCharts from '../components/ClassGamificationCharts';
import AttendanceMarking from '../components/teacher/AttendanceMarking';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';

const TeacherDashboard = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedClass, setSelectedClass] = useState(null);
  const [activeTab, setActiveTab] = useState('classes');
  const [activeClassForAttendance, setActiveClassForAttendance] = useState(null);

  useEffect(() => {
    const fetchClasses = async () => {
      if (user?.school_id) {
        try {
          const classesData = await classService.getClassesBySchool(user.school_id);
          setClasses(classesData);
        } catch (error) {
          toast.error('Failed to fetch classes.');
        }
      }
      setIsLoading(false);
    };
    fetchClasses();
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleMarkAttendance = (classId) => {
    setActiveClassForAttendance(classId);
    setActiveTab('attendance');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-xl font-semibold text-gray-900">Teacher Dashboard</h1>
            <button onClick={handleLogout} className="p-2 text-gray-600 hover:text-gray-900">Logout</button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Welcome, {user?.name}!</h2>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="classes" className="flex items-center">
              <BookOpen className="h-4 w-4 mr-2" />
              My Classes
            </TabsTrigger>
            <TabsTrigger value="attendance" className="flex items-center">
              <UserCheck className="h-4 w-4 mr-2" />
              Mark Attendance
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="classes">
            <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">My Classes</h3>
                <Calendar className="h-5 w-5 text-gray-600" />
              </div>
              <div className="space-y-4">
                {classes.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No classes assigned to you
                  </div>
                ) : (
                  classes.map((classItem) => (
                    <div key={classItem.id} className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                            <BookOpen className="h-5 w-5 text-blue-600" />
                          </div>
                          <div className="ml-3">
                            <h4 className="text-sm font-medium text-gray-900">{classItem.name}</h4>
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <Button onClick={() => handleMarkAttendance(classItem.id)} size="sm">
                            <UserCheck className="h-4 w-4 mr-1" />
                            Mark Attendance
                          </Button>
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm" onClick={() => setSelectedClass(classItem.id)}>
                                <BarChart3 className="h-4 w-4 mr-1" />
                                Charts
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Class Performance Charts</DialogTitle>
                              </DialogHeader>
                              <ClassGamificationCharts classId={selectedClass} />
                            </DialogContent>
                          </Dialog>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="attendance">
            {activeClassForAttendance ? (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Attendance: {classes.find(c => c.id === activeClassForAttendance)?.name}
                  </h3>
                  <div className="flex space-x-2">
                    <select
                      value={activeClassForAttendance}
                      onChange={(e) => setActiveClassForAttendance(e.target.value)}
                      className="px-3 py-1 border border-gray-300 rounded-md text-sm"
                    >
                      {classes.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <AttendanceMarking classId={activeClassForAttendance} />
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                No class selected for attendance
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default TeacherDashboard;