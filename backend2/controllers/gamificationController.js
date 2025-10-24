import GamificationService from '../services/GamificationService.js';
import PlanService from '../services/PlanService.js';
import Class from '../models/Class.js'; // Import Class model
import { getDbConnection } from '../config/db.js';
import { NotFoundError, ValidationError, ForbiddenError, InternalServerError } from '../errors/customErrors.js';

export const getTeacherLeaderboard = async (req, res) => {
  try {
    const { school_id } = req.query;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;
    
    if (!school_id) {
      throw new ValidationError('School ID is required');
    }

    // Authorization: Teachers can only see leaderboards for their school.
    // Headteachers/Admins can see leaderboards for any school.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      if (school_id !== authenticated_school_id) {
        throw new ForbiddenError('Unauthorized: You can only view the leaderboard for your own school.');
      }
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
    const { id: class_id } = req.params;
    const { period } = req.query;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;
    
    if (!class_id) {
      throw new ValidationError('Class ID is required');
    }

    // Verify that the class exists and belongs to the authenticated user's school
    const classRecord = await Class.findById(class_id);
    if (!classRecord) {
      throw new NotFoundError('Class not found');
    }

    // Authorization: Teachers can only see charts for classes in their school.
    // Headteachers/Admins can see charts for any class.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      if (classRecord.school_id !== authenticated_school_id) {
        throw new ForbiddenError('Unauthorized: You can only view charts for classes in your own school.');
      }
    }

    // Validate period
    const allowedPeriods = ['day', 'week', 'month', 'term', 'year']; // Define your allowed periods
    if (period && !allowedPeriods.includes(period)) {
      throw new ValidationError(`Invalid period. Allowed values are: ${allowedPeriods.join(', ')}`);
    }
    
    const charts = await GamificationService.getClassCharts(class_id, period);
    
    res.status(200).json(charts);
  } catch (error) {
    console.error('Error in getClassCharts:', error);
    if (error instanceof NotFoundError || error instanceof ValidationError || error instanceof ForbiddenError || error instanceof InternalServerError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    res.status(500).json({ error: 'An unexpected error occurred' });
  }
};