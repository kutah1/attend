import express from 'express';
import * as gamificationController from '../controllers/gamificationController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireProPlan } from '../middleware/plan.js';

const router = express.Router();

// Get teacher leaderboard
router.get('/teacher-leaderboard', requireAuth, requireProPlan, gamificationController.getTeacherLeaderboard);

// Get charts for a class
router.get('/class/:id/charts', requireAuth, requireProPlan, gamificationController.getClassCharts);

export default router;