import GamificationService from '../services/GamificationService.js';
import PlanService from '../services/PlanService.js';
import { getDbConnection } from '../config/db.js';
import { NotFoundError, ValidationError, ForbiddenError, InternalServerError } from '../errors/customErrors.js';

export const getTeacherLeaderboard = async (req, res) => {
  try {
    const { school_id } = req.query;
    
    if (!school_id) {
      throw new ValidationError('School ID is required');
    }
    
    // Check if school has access to gamification features
    const access = await PlanService.validateAccess(school_id, 'analytics');
    
    if (!access.hasAccess) {
      throw new ForbiddenError(`Analytics feature requires ${access.requiredPlan} plan. Current plan: ${access.planCode}`);
    }
    
    const leaderboard = await GamificationService.getTeacherLeaderboard(school_id);
    
    res.status(200).json(leaderboard);
  } catch (error) {
    console.error('Error in getTeacherLeaderboard:', error);
    if (error instanceof NotFoundError || error instanceof ValidationError || error instanceof ForbiddenError || error instanceof InternalServerError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    res.status(500).json({ error: 'An unexpected error occurred' });
  }
};

export const getClassCharts = async (req, res) => {
  try {
    const { id } = req.params;
    const { period } = req.query;
    
    if (!id) {
      throw new ValidationError('Class ID is required');
    }
    
    // Check if school has access to analytics features
    const db = await getDbConnection();
    const classInfo = await db.get('SELECT school_id FROM classes WHERE id = ?', [id]);
    
    if (!classInfo) {
      throw new NotFoundError('Class not found');
    }
    
    const access = await PlanService.validateAccess(classInfo.school_id, 'gamification');
    
    if (!access.hasAccess) {
      throw new ForbiddenError(`Analytics feature requires ${access.requiredPlan} plan. Current plan: ${access.planCode}`);
    }
    
    const charts = await GamificationService.getClassCharts(id, period);
    
    res.status(200).json(charts);
  } catch (error) {
    console.error('Error in getClassCharts:', error);
    if (error instanceof NotFoundError || error instanceof ValidationError || error instanceof ForbiddenError || error instanceof InternalServerError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    res.status(500).json({ error: 'An unexpected error occurred' });
  }
};