import React, { useState, useEffect } from 'react';
import { BarChart3, Calendar, Download, User } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import reportService from '../../services/reportService';
import classService from '../../services/classService';
import studentService from '../../services/studentService';
import { useAuthStore } from '../../store/authStore';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';

const AttendanceReports = () => {
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [classReportData, setClassReportData] = useState(null);
  const [studentReportData, setStudentReportData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuthStore();
  const [dateRange, setDateRange] = useState({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    to: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    if (user?.school_id) {
      fetchClasses();
      fetchStudents();
    }
  }, [user]);

  useEffect(() => {
    if (selectedClass) {
      fetchClassReportData();
    }
  }, [selectedClass, dateRange]);

  useEffect(() => {
    if (selectedStudent) {
      fetchStudentReportData();
    }
  }, [selectedStudent]);

  const fetchClasses = async () => {
    setIsLoading(true);
    try {
      const classesData = await classService.getClassesBySchool(user.school_id);
      setClasses(classesData);
      if (classesData.length > 0) {
        setSelectedClass(classesData[0].id);
      }
    } catch (error) {
      toast.error('Failed to fetch classes.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStudents = async () => {
    setIsLoading(true);
    try {
      const studentsData = await studentService.getStudentsBySchool(user.school_id);
      setStudents(studentsData);
      if (studentsData.length > 0) {
        setSelectedStudent(studentsData[0].id);
      }
    } catch (error) {
      toast.error('Failed to fetch students.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchClassReportData = async () => {
    setIsLoading(true);
    try {
      const data = await reportService.getClassReport(selectedClass, dateRange.from, dateRange.to);
      setClassReportData(data);
    } catch (error) {
      toast.error('Failed to fetch class report data.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStudentReportData = async () => {
    setIsLoading(true);
    try {
      const data = await reportService.getStudentReport(selectedStudent);
      setStudentReportData(data);
    } catch (error) {
      toast.error('Failed to fetch student report data.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Attendance Reports</h1>
        <Button><Download className="h-4 w-4 mr-2" />Export Report</Button>
      </div>

      <Card>
        <CardHeader><CardTitle>Class Report Filters</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
              <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <Input type="date" value={dateRange.from} onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <Input type="date" value={dateRange.to} onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })} />
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading && <p>Loading report...</p>}

      {classReportData && (
        <Card>
          <CardHeader><CardTitle>Class Attendance Summary for {classReportData.class_name}</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={classReportData.student_stats}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="student_code" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="attendance_rate" fill="#8884d8" name="Attendance Rate (%)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Student Report Filters</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Student</label>
            <select value={selectedStudent} onChange={(e) => setSelectedStudent(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
              {students.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
            </select>
          </div>
        </CardContent>
      </Card>

      {studentReportData && (
        <Card>
          <CardHeader><CardTitle>Student Attendance Report for {studentReportData.student_code}</CardTitle></CardHeader>
          <CardContent>
            <p>Class: {studentReportData.class_name}</p>
            <p>Overall Attendance Rate: {studentReportData.stats.attendance_rate}%</p>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={studentReportData.attendance_records}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="status" stroke="#8884d8" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AttendanceReports;