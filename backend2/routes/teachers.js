import express from 'express';
import * as teacherController from '../controllers/teacherController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Register a new teacher (unapproved by default)
router.post('/', requireAuth, teacherController.registerTeacher);

// Get all teachers, optionally filtered by school_id
router.get('/', teacherController.getTeachers);

// Get a specific teacher by ID
router.get('/:id', teacherController.getTeacherById);

// Approve a teacher (headteacher only)
router.post('/:id/approve', requireAuth, teacherController.approveTeacher);

// Update a teacher
router.put('/:id', requireAuth, teacherController.updateTeacher);

// Delete a teacher
router.delete('/:id', requireAuth, teacherController.deleteTeacher);

export default router;