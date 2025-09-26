import School from '../models/School.js';

export const requireProPlan = async (req, res, next) => {
  try {
    const school = await School.findById(req.user.school_id);
    if (school.plan_code !== 'pro') {
      return res.status(403).json({ error: 'This feature is only available for pro plan schools.' });
    }
    next();
  } catch (error) {
    console.error('Error in requireProPlan middleware:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};