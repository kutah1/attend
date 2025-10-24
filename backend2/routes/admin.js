import express from 'express';
import * as adminController from '../controllers/adminController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Get plan information for a school
router.get('/plan/:school_id', requireAuth, adminController.getPlanInfo);

// Update a school's plan
router.put('/plan/:school_id', requireAuth, adminController.updatePlan);

// Get all available plans and their details
router.get('/plans', requireAuth, adminController.getAllPlans);

// Get all import staging records
router.get('/imports', requireAuth, adminController.getImportStagingRecords);

// Get a specific import staging record by ID
router.get('/imports/:id', requireAuth, adminController.getImportStagingRecordById);

// Approve an import staging record
router.post('/imports/:id/approve', requireAuth, adminController.approveImportStagingRecord);

// Reject an import staging record
router.post('/imports/:id/reject', requireAuth, adminController.rejectImportStagingRecord);

export default router;