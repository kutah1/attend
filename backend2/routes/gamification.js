import express from 'express';
import * as gamificationController from '../controllers/gamificationController.js';

const router = express.Router();

// Get teacher leaderboard
router.get('/teacher-leaderboard', gamificationController.getTeacherLeaderboard);

// Get charts for a class
router.get('/class/:id/charts', gamificationController.getClassCharts);

export default router;