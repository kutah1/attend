import express from 'express';
import * as reportController from '../controllers/reportController.js';

const router = express.Router();

// Get attendance report for a class
router.get('/class/:id', reportController.getClassReport);

// Get attendance report for a student
router.get('/student/:id', reportController.getStudentReport);

export default router;