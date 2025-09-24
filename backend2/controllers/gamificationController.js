import GamificationService from '../services/GamificationService.js';
import PlanService from '../services/PlanService.js';
import { getDbConnection } from '../config/db.js';

export const getTeacherLeaderboard = async (req, res) => {
  try {
    const { school_id } = req.query;
    
    if (!school_id) {
      return res.status(400).json({ error: 'School ID is required' });
    }
    
    // Check if school has access to gamification features
    const access = await PlanService.validateAccess(school_id, 'analytics');
    
    if (!access.hasAccess) {
      return res.status(403).json({ 
        error: `Analytics feature requires ${access.requiredPlan} plan. Current plan: ${access.planCode}` 
      });
    }
    
    const leaderboard = await GamificationService.getTeacherLeaderboard(school_id);
    
    res.status(200).json(leaderboard);
  } catch (error) {
    console.error('Error in getTeacherLeaderboard:', error);
    res.status(500).json({ error: error.message });
  }
};

export const getClassCharts = async (req, res) => {
  try {
    const { id } = req.params;
    const { period } = req.query;
    
    if (!id) {
      return res.status(400).json({ error: 'Class ID is required' });
    }
    
    // Check if school has access to analytics features
    const db = await getDbConnection();
    const classInfo = await db.get('SELECT school_id FROM classes WHERE id = ?', [id]);
    await db.close();
    
    if (!classInfo) {
      return res.status(404).json({ error: 'Class not found' });
    }
    
    const access = await PlanService.validateAccess(classInfo.school_id, 'analytics');
    
    if (!access.hasAccess) {
      return res.status(403).json({ 
        error: `Analytics feature requires ${access.requiredPlan} plan. Current plan: ${access.planCode}` 
      });
    }
    
    const charts = await GamificationService.getClassCharts(id, period);
    
    res.status(200).json(charts);
  } catch (error) {
    console.error('Error in getClassCharts:', error);
    res.status(error.message === 'Class not found' ? 404 : 500).json({ error: error.message });
  }
};