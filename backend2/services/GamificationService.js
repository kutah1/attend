import { createClient } from '@supabase/supabase-js';
import { getDbConnection } from '../config/db.js';
// ... (rest of the imports)

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

class GamificationService {
  static async getTeacherLeaderboard(schoolId) {
    try {
      // Fetch teacher stats directly from Supabase
      const { data: teacherStatsRaw, error: statsError } = await supabase
        .from('attendance')
        .select('teacher_code, status')
        .eq('school_id', schoolId);

      if (statsError) throw statsError;

      // ... (rest of the logic remains the same, but using Supabase data)

    } catch (error) {
      console.error('Error getting teacher leaderboard from Supabase:', error);
      throw new InternalServerError('Failed to retrieve teacher leaderboard');
    }
  }

  static async getClassCharts(classId, period = 'month') {
    try {
      // Fetch attendance data for the class directly from Supabase
      const { startDate, endDate } = this.getDateRange(period);
      const { data: attendanceData, error: attendanceError } = await supabase
        .from('attendance')
        .select('date, status')
        .eq('class_id', classId)
        .gte('date', startDate)
        .lte('date', endDate);

      if (attendanceError) throw attendanceError;

      // ... (rest of the logic remains the same, but using Supabase data)

    } catch (error) {
      console.error('Error getting class charts from Supabase:', error);
      throw error;
    }
  }

  // ... (helper functions remain unchanged)
}

export default GamificationService;