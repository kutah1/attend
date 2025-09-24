import express from 'express';
import * as reportController from '../controllers/reportController.js';

const router = express.Router();

// Export attendance data as CSV
router.post('/csv', reportController.exportCsv);

// Import attendance data from CSV
router.post('/restore', reportController.importCsv);

export default router;