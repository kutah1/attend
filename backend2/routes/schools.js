import express from 'express';
import * as schoolController from '../controllers/schoolController.js';
import { upload } from '../controllers/schoolController.js'; // Import upload middleware

const router = express.Router();

// Create a new school
router.post('/', schoolController.createSchool);

// Get all schools
router.get('/', schoolController.getSchools);

// Get a specific school by ID
router.get('/:id', schoolController.getSchoolById);

// Update a school
router.put('/:id', schoolController.updateSchool);

// Delete a school
router.delete('/:id', schoolController.deleteSchool);

// Export students by school
router.get('/:id/students/export', schoolController.exportStudentsBySchool);

// Bulk import classes by school
router.post('/:id/classes/import', upload.single('csvFile'), schoolController.importClassesBySchool);

// Bulk import teachers by school
router.post('/:id/teachers/import', upload.single('csvFile'), schoolController.importTeachersBySchool);

export default router;