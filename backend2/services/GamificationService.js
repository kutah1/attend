import { getDbConnection } from '../config/db.js';

class GamificationService {
  static async getTeacherLeaderboard(schoolId) {
    const db = await getDbConnection();
    
    try {
      // Get all teachers in this school
      const teachers = await db.all(
        'SELECT * FROM teachers WHERE school_id = ? AND approved = 1',
        [schoolId]
      );
      
      // Get attendance records for each teacher
      const teacherStats = [];
      
      for (const teacher of teachers) {
        // Get total number of attendance records submitted
        const recordCount = await db.get(
          'SELECT COUNT(*) as count FROM attendance WHERE teacher_code = ?',
          [teacher.teacher_code]
        );
        
        // Get most recent submission date
        const latestSubmission = await db.get(
          'SELECT MAX(updated_at) as latest FROM attendance WHERE teacher_code = ?',
          [teacher.teacher_code]
        );
        
        // Get daily streak (consecutive days with submissions)
        const streak = await this.calculateStreak(db, teacher.teacher_code);
        
        teacherStats.push({
          teacher_code: teacher.teacher_code,
          role: teacher.role,
          stats: {
            total_records: recordCount.count,
            latest_submission: latestSubmission.latest,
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
      throw error;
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
        throw new Error('Class not found');
      }
      
      // Calculate date range based on period
      const { startDate, endDate } = this.getDateRange(period);
      
      // Get all students in this class
      const students = await db.all('SELECT * FROM students WHERE class_id = ?', [classId]);
      
      // Get attendance data for the class in the date range
      const attendanceData = await db.all(`
        SELECT a.date, a.status, COUNT(*) as count
        FROM attendance a
        JOIN students s ON a.student_code = s.student_code
        WHERE s.class_id = ? AND a.date BETWEEN ? AND ?
        GROUP BY a.date, a.status
        ORDER BY a.date
      `, [classId, startDate, endDate]);
      
      // Organize data by date
      const chartData = {};
      attendanceData.forEach(record => {
        if (!chartData[record.date]) {
          chartData[record.date] = {
            date: record.date,
            present: 0,
            absent: 0,
            late: 0,
            total: students.length
          };
        }
        
        chartData[record.date][record.status] = record.count;
      });
      
      // Calculate attendance rate for each day
      Object.values(chartData).forEach(dayData => {
        dayData.attendance_rate = (
          (dayData.present + (dayData.late * 0.5)) / dayData.total * 100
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
    // Get all dates with submissions, ordered by date
    const dates = await db.all(
      `SELECT DISTINCT date FROM attendance 
       WHERE teacher_code = ? 
       ORDER BY date DESC`,
      [teacherCode]
    );
    
    if (dates.length === 0) return 0;
    
    // Calculate streak of consecutive days
    let streak = 1;
    for (let i = 0; i < dates.length - 1; i++) {
      const currentDate = new Date(dates[i].date);
      const nextDate = new Date(dates[i + 1].date);
      
      // Calculate difference in days
      const diffTime = Math.abs(currentDate - nextDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        streak++;
      } else {
        break;
      }
    }
    
    return streak;
  }
  
  static getDateRange(period) {
    const endDate = new Date().toISOString().split('T')[0]; // Today
    let startDate;
    
    switch (period) {
      case 'week':
        startDate = new Date();
        startDate.setDate(startDate.getDate() - 7);
        startDate = startDate.toISOString().split('T')[0];
        break;
      case 'month':
        startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 1);
        startDate = startDate.toISOString().split('T')[0];
        break;
      case 'quarter':
        startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 3);
        startDate = startDate.toISOString().split('T')[0];
        break;
      case 'year':
        startDate = new Date();
        startDate.setFullYear(startDate.getFullYear() - 1);
        startDate = startDate.toISOString().split('T')[0];
        break;
      default:
        startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 1);
        startDate = startDate.toISOString().split('T')[0];
    }
    
    return { startDate, endDate };
  }
  
  static calculateTrends(dailyData) {
    if (dailyData.length === 0) {
      return {
        attendance_rate: { trend: 'stable', value: 0 },
        present_rate: { trend: 'stable', value: 0 },
        absent_rate: { trend: 'stable', value: 0 }
      };
    }
    
    // Calculate averages for first half and second half of the period
    const halfIndex = Math.floor(dailyData.length / 2);
    
    const firstHalf = dailyData.slice(0, halfIndex);
    const secondHalf = dailyData.slice(halfIndex);
    
    // Calculate average attendance rate for both halves
    const calculateAverage = (data, property) => {
      if (data.length === 0) return 0;
      const sum = data.reduce((total, day) => total + parseFloat(day[property] || 0), 0);
      return sum / data.length;
    };
    
    const firstHalfAttendanceRate = calculateAverage(firstHalf, 'attendance_rate');
    const secondHalfAttendanceRate = calculateAverage(secondHalf, 'attendance_rate');
    
    // Calculate present and absent rates
    const calculateRateAverage = (data, status) => {
      if (data.length === 0) return 0;
      const sum = data.reduce((total, day) => {
        return total + (day[status] / day.total * 100);
      }, 0);
      return sum / data.length;
    };
    
    const firstHalfPresentRate = calculateRateAverage(firstHalf, 'present');
    const secondHalfPresentRate = calculateRateAverage(secondHalf, 'present');
    
    const firstHalfAbsentRate = calculateRateAverage(firstHalf, 'absent');
    const secondHalfAbsentRate = calculateRateAverage(secondHalf, 'absent');
    
    // Determine trends
    const determineTrend = (first, second) => {
      const difference = second - first;
      if (difference > 5) return 'improving';
      if (difference < -5) return 'declining';
      return 'stable';
    };
    
    return {
      attendance_rate: {
        trend: determineTrend(firstHalfAttendanceRate, secondHalfAttendanceRate),
        value: calculateAverage(dailyData, 'attendance_rate').toFixed(2)
      },
      present_rate: {
        trend: determineTrend(firstHalfPresentRate, secondHalfPresentRate),
        value: ((firstHalfPresentRate + secondHalfPresentRate) / 2).toFixed(2)
      },
      absent_rate: {
        trend: determineTrend(firstHalfAbsentRate, secondHalfAbsentRate),
        value: ((firstHalfAbsentRate + secondHalfAbsentRate) / 2).toFixed(2)
      }
    };
  }
}

export default GamificationService;