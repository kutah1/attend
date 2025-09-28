import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as authController from '../controllers/authController.js';

const router = express.Router();

// Login endpoint
router.post('/login', authController.login);

// Verify token endpoint
router.get('/verify', requireAuth, authController.verifyToken);

// Profile endpoint
router.get('/profile', requireAuth, authController.getProfile);

// Change password endpoint
router.post('/change-password', requireAuth, authController.changePassword);

// Forgot password endpoint
router.post('/forgot-password', authController.forgotPassword);

// Reset password endpoint
router.post('/reset-password', authController.resetPassword);

export default router;