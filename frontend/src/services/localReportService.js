/**
 * Local Report Service
 *
 * Provides methods for generating reports from local IndexedDB data
 * Supports offline-first approach for viewing reports
 */

import dbService, { STORES } from './dbService';

import { toast } from 'sonner';

const localReportService = {
  /**
   * Get dashboard summary stats from local data
   * @param {string} schoolId - School ID
   * @returns {Promise<Object>} Dashboard summary stats
   */
  getDashboardSummary: async (schoolId) => {
    try {
      // Fetch data from local IndexedDB
      const students = await dbService.queryByIndex(STORES.STUDENTS, 'school_id', schoolId);
      const teachers = await dbService.queryByIndex(STORES.TEACHERS, 'school_id', schoolId);
      const classes = await dbService.queryByIndex(STORES.CLASSES, 'school_id', schoolId);
      
      // Get today's attendance
      const today = new Date().toISOString().split('T')[0];
      const todayAttendance = await dbService.queryByIndex(STORES.ATTENDANCE, 'date', today);
      
      const presentToday = todayAttendance.filter(record => record.status === 'present').length;
      const absentToday = todayAttendance.filter(record => record.status === 'absent').length;
      const excusedToday = todayAttendance.filter(record => record.status === 'excused').length;
      const totalToday = presentToday + absentToday + excusedToday;
      
      // Calculate weekly and monthly rates
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - 7);
      const monthStart = new Date();
      monthStart.setDate(monthStart.getDate() - 30);
      
      // Get all students in the school first
      const schoolStudents = await dbService.queryByIndex(
        STORES.STUDENTS,
        'school_id',
        schoolId
      );

      // Then get attendance records for these students
      const studentCodes = schoolStudents.map(student => student.student_code);
      const allAttendance = [];
      
      // Fetch attendance records for each student
      for (const studentCode of studentCodes) {
        const studentAttendance = await dbService.queryByIndex(
          STORES.ATTENDANCE,
          'student_code',
          studentCode
        );
        allAttendance.push(...studentAttendance);
      }
      
      const weeklyAttendance = allAttendance.filter(
        record => new Date(record.date) >= weekStart
      );
      
      const monthlyAttendance = allAttendance.filter(
        record => new Date(record.date) >= monthStart
      );
      
      return {
        totalStudents: students.length || 0,
        totalTeachers: teachers.length || 0,
        totalClasses: classes.length || 0,
        todayAttendanceRate: totalToday > 0 ? ((presentToday / totalToday) * 100).toFixed(1) : 0,
        presentToday,
        absentToday,
        excusedToday,
        weeklyAttendanceRate: weeklyAttendance.length > 0 
          ? ((weeklyAttendance.filter(r => r.status === 'present').length / weeklyAttendance.length) * 100).toFixed(1)
          : 0,
        monthlyAttendanceRate: monthlyAttendance.length > 0
          ? ((monthlyAttendance.filter(r => r.status === 'present').length / monthlyAttendance.length) * 100).toFixed(1)
          : 0
      };
    } catch (error) {
      console.error('Error getting dashboard summary locally:', error);
      toast.error('Failed to load dashboard summary data.');
      throw error;
    }
  },

  /**
   * Get class report from local data, with server fallback/update
   * @param {string} classId - Class ID
   * @param {string} fromDate - Start date in YYYY-MM-DD format
   * @param {string} toDate - End date in YYYY-MM-DD format
   * @returns {Promise<Object>} Class report data
   */
  getClassReport: async (classId, fromDate, toDate) => {
    try {
      // Generate report from local IndexedDB data
      const localAttendanceRecords = await dbService.queryByIndex(
        STORES.ATTENDANCE,
        'class_id',
        classId
      );

      // Filter by date range
      const filteredRecords = localAttendanceRecords.filter(record => {
        const recordDate = new Date(record.date);
        const start = new Date(fromDate);
        const end = new Date(toDate);
        return recordDate >= start && recordDate <= end;
      });

      // Fetch students for the class locally
      const localStudents = await dbService.queryByIndex(
        STORES.STUDENTS,
        'class_id',
        classId
      );

      // Calculate student stats and class average (simplified for local)
      const studentStats = localStudents.map(student => {
        const studentAttendance = filteredRecords.filter(rec => rec.student_code === student.student_code);
        const totalDays = studentAttendance.length;
        const present = studentAttendance.filter(rec => rec.status === 'present').length;
        const absent = studentAttendance.filter(rec => rec.status === 'absent').length;
        const late = studentAttendance.filter(rec => rec.status === 'late').length;
        const attendanceRate = totalDays > 0 ? ((present + late) / totalDays) * 100 : 0;

        return {
          student_code: student.student_code,
          student_name: `${student.first_name} ${student.last_name}`,
          total_days: totalDays,
          present,
          absent,
          late,
          attendance_rate: attendanceRate.toFixed(2)
        };
      });

      const totalAttendanceRate = studentStats.reduce((sum, stats) => sum + parseFloat(stats.attendance_rate), 0);
      const classAverageAttendanceRate = studentStats.length > 0 ? (totalAttendanceRate / studentStats.length).toFixed(2) : 0;

      const localClass = await dbService.getById(STORES.CLASSES, classId);

      return {
        class_id: classId,
        class_name: localClass?.name || 'Unknown Class',
        date_range: { from: fromDate, to: toDate },
        student_stats: studentStats,
        class_average: { attendance_rate: classAverageAttendanceRate }
      };

    } catch (error) {
      console.error('Error getting class report locally:', error);
      toast.error('Failed to load class report data.');
      throw error;
    }
  },

  /**
   * Get student report from local data, with server fallback/update
   * @param {string} studentId - Student ID
   * @returns {Promise<Object>} Student report data
   */
  getStudentReport: async (studentId) => {
    try {
      // Generate report from local IndexedDB data
      const localStudent = await dbService.getById(STORES.STUDENTS, studentId);
      if (!localStudent) {
        throw new Error(`Student with ID ${studentId} not found locally`);
      }

      const localAttendanceRecords = await dbService.queryByIndex(
        STORES.ATTENDANCE,
        'student_code',
        localStudent.student_code
      );

      const totalDays = localAttendanceRecords.length;
      const present = localAttendanceRecords.filter(rec => rec.status === 'present').length;
      const absent = localAttendanceRecords.filter(rec => rec.status === 'absent').length;
      const late = localAttendanceRecords.filter(rec => rec.status === 'late').length;
      const attendanceRate = totalDays > 0 ? ((present + late) / totalDays) * 100 : 0;

      return {
        student_code: localStudent.student_code,
        student_id: localStudent.id,
        class_name: (await dbService.getById(STORES.CLASSES, localStudent.class_id))?.name || 'Unknown Class',
        attendance_records: localAttendanceRecords.map(rec => ({ date: rec.date, status: rec.status })),
        stats: {
          present,
          absent,
          late,
          total_days: totalDays,
          attendance_rate: attendanceRate.toFixed(2)
        }
      };

    } catch (error) {
      console.error('Error getting student report locally:', error);
      toast.error('Failed to load student report data.');
      throw error;
    }
  }
};

export default localReportService;