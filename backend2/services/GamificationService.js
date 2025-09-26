import { getDbConnection } from '../config/db.js';
import { NotFoundError, InternalServerError } from '../errors/customErrors.js';

class GamificationService {
  static async getTeacherLeaderboard(schoolId) {
    const db = await getDbConnection();
    
    try {
      const teacherStatsRaw = await db.all(
        `SELECT
          t.teacher_code,
          t.role,
          COUNT(a.id) AS total_records,
          MAX(a.updated_at) AS latest_submission
        FROM teachers t
        LEFT JOIN attendance a ON t.teacher_code = a.teacher_code
        WHERE t.school_id = ? AND t.approved = 1
        GROUP BY t.teacher_code, t.role`,
        [schoolId]
      );

      const teacherStats = [];
      for (const teacher of teacherStatsRaw) {
        const streak = await this.calculateStreak(db, teacher.teacher_code);
        teacherStats.push({
          teacher_code: teacher.teacher_code,
          role: teacher.role,
          stats: {
            total_records: teacher.total_records || 0,
            latest_submission: teacher.latest_submission,
            streak
          }
        });
      }
      
      // Sort by total records (most active first)
      teacherStats.sort((a, b) => b.stats.total_records - a.stats.total_records);
      
      return {
        school_id: schoolId,
        leaderboard: teacherStats,
        updated_at: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error getting teacher leaderboard:', error);
      throw new InternalServerError('Failed to retrieve teacher leaderboard');
    } finally {
      await db.close();
    }
  }
  
  static async getClassCharts(classId, period = 'month') {
    const db = await getDbConnection();
    
    try {
      // Validate class exists
      const classRecord = await db.get('SELECT * FROM classes WHERE id = ?', [classId]);
      
      if (!classRecord) {
        throw new NotFoundError('Class not found');
      }
      
      // Calculate date range based on period
      const { startDate, endDate } = this.getDateRange(period);
      
      // Get all students in this class
      const students = await db.all('SELECT * FROM students WHERE class_id = ?', [classId]);
      const totalStudentsInClass = students.length;

      // Get attendance data for the class in the date range
      const attendanceData = await db.all(`
        SELECT a.date, a.status, COUNT(*) as count
        FROM attendance a
        JOIN students s ON a.student_code = s.student_code
        WHERE s.class_id = ? AND a.date BETWEEN ? AND ?
        GROUP BY a.date, a.status
        ORDER BY a.date
      `, [classId, startDate, endDate]);

      // Organize data by date, initializing all dates in the range
      const chartData = {};
      const allDates = GamificationService.getDatesInRange(startDate, endDate);

      allDates.forEach(date => {
        chartData[date] = {
          date: date,
          present: 0,
          absent: 0,
          late: 0,
          total: totalStudentsInClass
        };
      });

      attendanceData.forEach(record => {
        if (chartData[record.date]) {
          chartData[record.date][record.status] = record.count;
        }
      });

      // Account for implicitly absent students and calculate attendance rate for each day
      Object.values(chartData).forEach(dayData => {
        const explicitlyMarked = dayData.present + dayData.absent + dayData.late;
        const implicitlyAbsent = Math.max(0, totalStudentsInClass - explicitlyMarked);
        dayData.absent += implicitlyAbsent;

        dayData.attendance_rate = (
          (dayData.present / dayData.total * 100)
        ).toFixed(2);
      });
      
      // Convert to array for response
      const dailyChartData = Object.values(chartData);
      
      // Calculate overall trends
      const trends = this.calculateTrends(dailyChartData);
      
      return {
        class_id: classId,
        class_name: classRecord.name,
        period,
        date_range: { from: startDate, to: endDate },
        daily_data: dailyChartData,
        trends
      };
    } catch (error) {
      console.error('Error getting class charts:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async calculateStreak(db, teacherCode) {
    // Get all unique dates with submissions, ordered by date ASCENDING
    const dates = await db.all(
      `SELECT DISTINCT date FROM attendance
       WHERE teacher_code = ?
       ORDER BY date ASC`,
      [teacherCode]
    );

    if (dates.length === 0) return 0;

    // Convert date strings to Date objects (UTC midnight) for reliable comparison
    const submissionDates = dates.map(d => {
      const date = new Date(d.date);
      date.setUTCHours(0, 0, 0, 0);
      return date;
    });

    let streak = 0;
    if (submissionDates.length > 0) {
      // Start with 1 for the most recent day
      streak = 1;

      // Iterate backwards from the second most recent date
      for (let i = submissionDates.length - 2; i >= 0; i--) {
        const prevDate = submissionDates[i];
        const currentDate = submissionDates[i + 1];

        const diffTime = currentDate.getTime() - prevDate.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 1) {
          streak++;
        } else {
          // If there's a gap, the streak ends here
          break;
        }
      }
    }

    return streak;
  }
  
  static getDateRange(period) {
    const today = new Date();
    const endDate = today.toISOString().split('T')[0]; // YYYY-MM-DD format for today

    let startDateTime = new Date(today); // Start with a Date object for calculations

    switch (period) {
      case 'week':
        startDateTime.setDate(today.getDate() - 7);
        break;
      case 'month':
        startDateTime.setMonth(today.getMonth() - 1);
        break;
      case 'quarter':
        startDateTime.setMonth(today.getMonth() - 3);
        break;
      case 'year':
        startDateTime.setFullYear(today.getFullYear() - 1);
        break;
      default: // Default to month
        startDateTime.setMonth(today.getMonth() - 1);
    }

    const startDate = startDateTime.toISOString().split('T')[0]; // YYYY-MM-DD format for calculated start date

    return { startDate, endDate };
  }
  
  static getDatesInRange(startDateStr, endDateStr) {
    const dates = [];
    let currentDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);

    while (currentDate <= endDate) {
      dates.push(currentDate.toISOString().split('T')[0]);
      currentDate.setDate(currentDate.getDate() + 1);
    }
    return dates;
  }

  static calculateTrends(dailyData) {
    if (dailyData.length < 2) {
      return {
        attendance_rate: { trend: 'stable', value: 0 },
        present_rate: { trend: 'stable', value: 0 },
        absent_rate: { trend: 'stable', value: 0 }
      };
    }

    const halfIndex = Math.floor(dailyData.length / 2);
    const firstHalf = dailyData.slice(0, halfIndex);
    const secondHalf = dailyData.slice(halfIndex);

    // Helper to calculate the average of a specific property (e.g., attendance_rate)
    const calculateAverageOfProperty = (data, property) => {
      if (data.length === 0) return 0;
      const sum = data.reduce((total, day) => total + parseFloat(day[property] || 0), 0);
      return sum / data.length;
    };

    // Helper to calculate the overall percentage for a status (e.g., present, absent) across multiple days
    const calculateOverallPercentage = (data, status) => {
      if (data.length === 0) return 0;
      const totalStatusCount = data.reduce((sum, day) => sum + day[status], 0);
      const totalOverallStudents = data.reduce((sum, day) => sum + day.total, 0);
      return totalOverallStudents === 0 ? 0 : (totalStatusCount / totalOverallStudents) * 100;
    };

    // Calculate rates for trend determination (using overall percentage for halves)
    const firstHalfAttendanceRate = calculateAverageOfProperty(firstHalf, 'attendance_rate');
    const secondHalfAttendanceRate = calculateAverageOfProperty(secondHalf, 'attendance_rate');

    const firstHalfPresentRate = calculateOverallPercentage(firstHalf, 'present');
    const secondHalfPresentRate = calculateOverallPercentage(secondHalf, 'present');

    const firstHalfAbsentRate = calculateOverallPercentage(firstHalf, 'absent');
    const secondHalfAbsentRate = calculateOverallPercentage(secondHalf, 'absent');

    // Determine trends
    const determineTrend = (first, second) => {
      if (first === 0 && second > 0) return 'improving';
      if (first > 0 && second === 0) return 'declining';
      if (first === 0 && second === 0) return 'stable';

      const difference = second - first;
      if (difference > 5) return 'improving'; // Threshold of 5 percentage points
      if (difference < -5) return 'declining';
      return 'stable';
    };

    // Calculate overall averages for the 'value' field (for the entire period)
    const overallAttendanceRate = calculateAverageOfProperty(dailyData, 'attendance_rate');
    const overallPresentRate = calculateOverallPercentage(dailyData, 'present');
    const overallAbsentRate = calculateOverallPercentage(dailyData, 'absent');

    return {
      attendance_rate: {
        trend: determineTrend(firstHalfAttendanceRate, secondHalfAttendanceRate),
        value: overallAttendanceRate.toFixed(2)
      },
      present_rate: {
        trend: determineTrend(firstHalfPresentRate, secondHalfPresentRate),
        value: overallPresentRate.toFixed(2)
      },
      absent_rate: {
        trend: determineTrend(firstHalfAbsentRate, secondHalfAbsentRate),
        value: overallAbsentRate.toFixed(2)
      }
    };
  }
}

export default GamificationService;