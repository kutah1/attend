import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/Card';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../db';
import useAuthStore from '../../../stores/authStore';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042']; // A modern color palette

const ReportTab = () => {
  const { schoolId } = useAuthStore();

  const allAttendance = useLiveQuery(
    () => schoolId ? db.attendance.where({ school_id: schoolId }).toArray() : [],
    [schoolId]
  ) || [];

  const rawStudents = useLiveQuery(
    () => schoolId ? db.students_local.where({ school_id: schoolId }).toArray() : [],
    [schoolId]
  ) || [];

  const allClasses = useLiveQuery(
    () => schoolId ? db.classes.where({ school_id: schoolId }).toArray() : [],
    [schoolId]
  ) || [];

  const allTeachers = useLiveQuery(
    () => schoolId ? db.teachers_local.where({ school_id: schoolId }).toArray() : [],
    [schoolId]
  ) || [];

  const [summaryData, setSummaryData] = useState({
    totalStudents: 0,
    totalTeachers: 0,
    totalClasses: 0,
    overallAttendancePercentage: 0,
    totalPresent: 0,
    totalAbsent: 0,
    totalLate: 0,
    totalExcused: 0,
  });

  const [chartData, setChartData] = useState([]);

  const classMap = useMemo(() => {
    return new Map(allClasses.map(cls => [cls.id, cls.name]));
  }, [allClasses]);

  const allStudents = useMemo(() => {
    return rawStudents.map(student => ({
      ...student,
      className: student.class_id ? classMap.get(student.class_id) || 'N/A' : 'N/A',
    }));
  }, [rawStudents, classMap]);

  const attendanceStatusData = useMemo(() => {
    const data = [
      { name: 'Present', value: summaryData.totalPresent },
      { name: 'Absent', value: summaryData.totalAbsent },
      { name: 'Late', value: summaryData.totalLate },
      { name: 'Excused', value: summaryData.totalExcused },
    ];
    return data.filter(item => item.value > 0);
  }, [summaryData]);

  const classAttendanceData = useMemo(() => {
    const classAttendance = {};
    allClasses.forEach(cls => {
      classAttendance[cls.id] = { name: cls.name, present: 0, total: 0 };
    });

    allAttendance.forEach(record => {
      if (classAttendance[record.class_id]) {
        classAttendance[record.class_id].total++;
        if (['present', 'late', 'excused'].includes(record.status)) {
          classAttendance[record.class_id].present++;
        }
      }
    });

    return Object.values(classAttendance).map(cls => ({
      name: cls.name,
      attendancePercentage: cls.total > 0 ? (cls.present / cls.total) * 100 : 0,
    })).filter(cls => cls.attendancePercentage > 0);
  }, [allAttendance, allClasses]);

  useEffect(() => {
    if (!schoolId) return;

    const totalStudents = allStudents.length;
    const totalTeachers = allTeachers.length;
    const totalClasses = allClasses.length;

    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLate = 0;
    let totalExcused = 0;
    let totalRecords = 0;

    allAttendance.forEach(record => {
      totalRecords++;
      switch (record.status) {
        case 'present':
          totalPresent++;
          break;
        case 'absent':
          totalAbsent++;
          break;
        case 'late':
          totalLate++;
          break;
        case 'excused':
          totalExcused++;
          break;
        default:
          break;
      }
    });

    const overallAttendancePercentage = totalRecords > 0
      ? ((totalPresent + totalLate + totalExcused) / totalRecords) * 100
      : 0;

    setSummaryData({
      totalStudents,
      totalTeachers,
      totalClasses,
      overallAttendancePercentage: overallAttendancePercentage.toFixed(2),
      totalPresent,
      totalAbsent,
      totalLate,
      totalExcused,
    });

    const monthlyAttendance = {};
    allAttendance.forEach(record => {
      const month = new Date(record.date).toLocaleString('default', { month: 'short', year: 'numeric' });
      if (!monthlyAttendance[month]) {
        monthlyAttendance[month] = { present: 0, total: 0 };
      }
      if (['present', 'late', 'excused'].includes(record.status)) {
        monthlyAttendance[month].present++;
      }
      monthlyAttendance[month].total++;
    });

    const newChartData = Object.keys(monthlyAttendance).map(month => ({
      name: month,
      attendancePercentage: (monthlyAttendance[month].total > 0
        ? (monthlyAttendance[month].present / monthlyAttendance[month].total) * 100
        : 0),
    }));

    console.log('newChartData:', newChartData);
    setChartData(newChartData);

  }, [schoolId, allAttendance, allStudents, allTeachers, allClasses]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Reports</CardTitle>
        <CardDescription>View interactive reports and analytics.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summaryData.totalStudents}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Total Teachers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summaryData.totalTeachers}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Total Classes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summaryData.totalClasses}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Overall Attendance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summaryData.overallAttendancePercentage}%</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Total Present</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summaryData.totalPresent}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Total Absent</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summaryData.totalAbsent}</div>
            </CardContent>
          </Card>
        </div>

        <div className="h-[300px]">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{
                  top: 5, right: 30, left: 20, bottom: 5,
                }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="attendancePercentage" stroke="#0088FE" activeDot={{ r: 8 }} animationDuration={300} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500">
              No monthly attendance data available.
            </div>
          )}
        </div>

        <div className="h-[300px]">
          {attendanceStatusData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={attendanceStatusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  innerRadius={70} // For donut effect
                  fill="#8884d8"
                  label
                  animationDuration={300}
                >
                  {attendanceStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500">
              No attendance status data available.
            </div>
          )}
        </div>

        <div className="h-[300px]">
          {classAttendanceData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classAttendanceData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="attendancePercentage" fill="#00C49F" animationDuration={300} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500">
              No class-wise attendance data available.
            </div>
          )}
        </div>

      </CardContent>
    </Card>
  );
};

export default ReportTab;
