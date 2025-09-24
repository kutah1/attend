import express from 'express';
import * as attendanceController from '../controllers/attendanceController.js';

const router = express.Router();

// Mark attendance for a single student
router.post('/mark', attendanceController.markAttendance);

// Mark attendance for multiple students
router.post('/mark/bulk', attendanceController.markBulkAttendance);

// Get attendance records with various filters
router.get('/', attendanceController.getAttendance);

export default router;