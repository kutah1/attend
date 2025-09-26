import express from 'express';
import * as attendanceController from '../controllers/attendanceController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Mark attendance for a single student
router.post('/mark', requireAuth, attendanceController.markAttendance);

// Mark attendance for multiple students
router.post('/mark/bulk', requireAuth, attendanceController.markBulkAttendance);

// Get attendance records with various filters
router.get('/', requireAuth, attendanceController.getAttendance);

// Update an attendance record
router.put('/:id', requireAuth, attendanceController.updateAttendance);

// Delete an attendance record
router.delete('/:id', requireAuth, attendanceController.deleteAttendance);

export default router;