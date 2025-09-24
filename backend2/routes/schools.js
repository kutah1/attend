import express from 'express';
import * as schoolController from '../controllers/schoolController.js';

const router = express.Router();

// Create a new school
router.post('/', schoolController.createSchool);

// Get all schools
router.get('/', schoolController.getSchools);

// Get a specific school by ID
router.get('/:id', schoolController.getSchoolById);

// Update a school
router.put('/:id', schoolController.updateSchool);

export default router;