import express from 'express';
import * as teacherController from '../controllers/teacherController.js';

const router = express.Router();

// Register a new teacher (unapproved by default)
router.post('/', teacherController.registerTeacher);

// Get all teachers, optionally filtered by school_id
router.get('/', teacherController.getTeachers);

// Get a specific teacher by ID
router.get('/:id', teacherController.getTeacherById);

// Approve a teacher (headteacher only)
router.post('/:id/approve', teacherController.approveTeacher);

export default router;