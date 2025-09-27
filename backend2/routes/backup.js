import express from 'express';
import * as reportController from '../controllers/reportController.js';
import { requireAuth, requireSchoolAccess } from '../middleware/auth.js';
import { getDbConnection } from '../config/db.js';

const router = express.Router();

// Apply authentication middleware to all routes
router.use(requireAuth);

// Get school_id from class_id for school access verification
router.use('/csv', async (req, res, next) => {
  try {
    const db = await getDbConnection();
    const { class_id } = req.query;
    
    if (!class_id) {
      return res.status(400).json({ error: 'Class ID is required' });
    }

    // Get school_id for the class
    const classData = await db.get(
      'SELECT school_id FROM classes WHERE id = ?',
      [class_id]
    );

    if (!classData) {
      return res.status(404).json({ error: 'Class not found' });
    }

    // Add school_id to request for access verification
    req.params.schoolId = classData.school_id;
    next();
  } catch (error) {
    console.error('Error getting class school:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Export attendance data as CSV
router.post('/csv', requireSchoolAccess, reportController.exportCsv);

// Import attendance data from CSV
router.post('/restore', requireSchoolAccess, reportController.importCsv);

export default router;