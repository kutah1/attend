import express from 'express';
import * as auditController from '../controllers/auditController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Get audit logs, optionally filtered by school_id and limit
router.get('/', requireAuth, auditController.getAuditLogs);

export default router;