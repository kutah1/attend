import express from 'express';
import * as adminController from '../controllers/adminController.js';

const router = express.Router();

// Get plan information for a school
router.get('/plan/:school_id', adminController.getPlanInfo);

// Update a school's plan
router.put('/plan/:school_id', adminController.updatePlan);

// Get all available plans and their details
router.get('/plans', adminController.getAllPlans);

export default router;