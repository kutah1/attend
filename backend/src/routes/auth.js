const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const { authenticate, generateToken, generateRefreshToken, MOCK_USERS } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// Rate limiting for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: {
    error: 'Too many authentication attempts. Please try again later.',
    retryAfter: '15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply rate limiting to auth routes
router.use(authLimiter);

/**
 * Login endpoint
 * POST /api/auth/login
 */
router.post('/login', [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
], async (req, res) => {
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString(),
      });
    }

    const { email, password } = req.body;

    // Find user (in production, this would query the database)
    const user = MOCK_USERS.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      logger.warn('Login attempt with invalid email', {
        email,
        ip: req.ip,
        requestId: req.requestId,
      });

      return res.status(401).json({
        error: 'Invalid email or password',
        code: 'INVALID_CREDENTIALS',
        timestamp: new Date().toISOString(),
      });
    }

    // For demo purposes, accept any password for mock users
    // In production, use: const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    const isValidPassword = password.length >= 6;

    if (!isValidPassword) {
      logger.warn('Login attempt with invalid password', {
        userId: user.id,
        email: user.email,
        ip: req.ip,
        requestId: req.requestId,
      });

      return res.status(401).json({
        error: 'Invalid email or password',
        code: 'INVALID_CREDENTIALS',
        timestamp: new Date().toISOString(),
      });
    }

    // Generate tokens
    const token = generateToken(user);
    const refreshToken = generateRefreshToken(user);

    // Update last login (in production, save to database)
    const updatedUser = {
      ...user,
      lastLogin: new Date().toISOString(),
    };

    logger.info('User logged in successfully', {
      userId: user.id,
      email: user.email,
      role: user.role,
      ip: req.ip,
      requestId: req.requestId,
    });

    res.json({
      message: 'Login successful',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role,
        school_id: updatedUser.school_id,
        avatar: updatedUser.avatar,
        employeeId: updatedUser.employeeId,
        lastLogin: updatedUser.lastLogin,
      },
      token,
      refreshToken,
      expiresIn: '24h',
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    logger.error('Login error', {
      error: error.message,
      stack: error.stack,
      requestId: req.requestId,
    });

    res.status(500).json({
      error: 'Internal server error during login',
      code: 'LOGIN_ERROR',
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * Logout endpoint
 * POST /api/auth/logout
 */
router.post('/logout', authenticate, (req, res) => {
  try {
    // In production, you would:
    // 1. Add token to blacklist
    // 2. Update user's last logout time
    // 3. Clear any sessions

    logger.info('User logged out', {
      userId: req.user.id,
      email: req.user.email,
      requestId: req.requestId,
    });

    res.json({
      message: 'Logout successful',
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    logger.error('Logout error', {
      error: error.message,
      userId: req.user?.id,
      requestId: req.requestId,
    });

    res.status(500).json({
      error: 'Internal server error during logout',
      code: 'LOGOUT_ERROR',
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * Get current user profile
 * GET /api/auth/me
 */
router.get('/me', authenticate, (req, res) => {
  try {
    res.json({
      user: {
        id: req.user.id,
        email: req.user.email,
        name: req.user.name,
        role: req.user.role,
        school_id: req.user.school_id,
        avatar: req.user.avatar,
        employeeId: req.user.employeeId,
      },
      tokenData: {
        iat: req.user.tokenData.iat,
        exp: req.user.tokenData.exp,
        issuer: req.user.tokenData.iss,
      },
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    logger.error('Get profile error', {
      error: error.message,
      userId: req.user?.id,
      requestId: req.requestId,
    });

    res.status(500).json({
      error: 'Internal server error',
      code: 'PROFILE_ERROR',
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * Refresh token endpoint
 * POST /api/auth/refresh
 */
router.post('/refresh', [
  body('refreshToken').notEmpty().withMessage('Refresh token is required'),
], (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString(),
      });
    }

    // In production, verify refresh token and generate new access token
    // For now, return a success message
    res.json({
      message: 'Token refresh not yet implemented',
      code: 'NOT_IMPLEMENTED',
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    logger.error('Token refresh error', {
      error: error.message,
      requestId: req.requestId,
    });

    res.status(500).json({
      error: 'Internal server error during token refresh',
      code: 'REFRESH_ERROR',
      timestamp: new Date().toISOString(),
    });
  }
});

module.exports = router;