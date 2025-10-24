import express from 'express';
import * as classController from '../controllers/classController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Create a new class
router.post('/', classController.createClass);

// Get all classes, optionally filtered by school_id
router.get('/', classController.getClasses);

// Get a specific class by ID
router.get('/:id', classController.getClassById);

// Update a class
router.put('/:id', classController.updateClass);

// Delete a class
router.delete('/:id', requireAuth, classController.deleteClass);

// Export students by class
router.get('/:id/students/export', classController.exportStudentsByClass);

export default router;