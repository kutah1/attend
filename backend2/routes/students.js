import express from 'express';
import * as studentController from '../controllers/studentController.js';

const router = express.Router();

// Create a new student
router.post('/', studentController.createStudent);

// Get all students, optionally filtered by school_id and class_id
router.get('/', studentController.getStudents);

// Get a specific student by ID
router.get('/:id', studentController.getStudentById);

// Update a student
router.put('/:id', studentController.updateStudent);

// Delete a student
router.delete('/:id', studentController.deleteStudent);

export default router;