import express from 'express';
import { pushChanges, pullChanges } from '../controllers/syncController.js';
import { authenticateToken } from '../middleware/auth.js'; // Assuming an auth middleware exists

import { validatePushChanges } from '../middleware/validation.js';

const router = express.Router();

// Apply authentication middleware to sync routes
router.use(authenticateToken);

router.post('/push', validatePushChanges, pushChanges);
router.get('/pull', pullChanges);

export default router;
