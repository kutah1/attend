import express from 'express';
import * as attendanceQueueController from '../controllers/attendanceQueueController.js';

const router = express.Router();

// Create a new attendance queue record
router.post('/', attendanceQueueController.createAttendanceQueue);

// Get all attendance queue records
router.get('/', attendanceQueueController.getAttendanceQueues);

// Get a specific attendance queue record by ID
router.get('/:id', attendanceQueueController.getAttendanceQueueById);

// Update an attendance queue record
router.put('/:id', attendanceQueueController.updateAttendanceQueue);

// Delete an attendance queue record
router.delete('/:id', attendanceQueueController.deleteAttendanceQueue);

export default router;