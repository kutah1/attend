const jwt = require('jsonwebtoken');
const config = require('../config/env');
const logger = require('../utils/logger');

/**
 * JWT Authentication Middleware
 * Validates JWT tokens and adds user info to request object
 */

// Mock user data for development (will be replaced with database queries)
const MOCK_USERS = [
  {
    id: '1',
    email: 'headteacher@school.edu',
    name: 'Dr. Sarah Johnson',
    role: 'headteacher',
    school_id: 'school_001',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b2e1b1b7?w=150&h=150&fit=crop&crop=face',
    employeeId: 'HT001',
  },
  {
    id: '2',
    email: 'teacher@school.edu',
    name: 'Mr. James Wilson',
    role: 'teacher',
    school_id: 'school_001',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face',
    employeeId: 'T001',
  }
];

/**
 * Generate JWT token for user
 */
function generateToken(user) {
  const payload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    school_id: user.school_id,
    iat: Math.floor(Date.now() / 1000),
  };

  return jwt.sign(payload, config.auth.jwtSecret, {
    expiresIn: config.auth.jwtExpiresIn,
    issuer: 'attendance-system',
    audience: 'attendance-app',
  });
}

/**
 * Generate refresh token
 */
function generateRefreshToken(user) {
  const payload = {
    userId: user.id,
    type: 'refresh',
    iat: Math.floor(Date.now() / 1000),
  };

  return jwt.sign(payload, config.auth.jwtSecret, {
    expiresIn: config.auth.refreshExpiresIn,
    issuer: 'attendance-system',
    audience: 'attendance-app',
  });
}

/**
 * Verify JWT token
 */
function verifyToken(token) {
  try {
    return jwt.verify(token, config.auth.jwtSecret, {
      issuer: 'attendance-system',
      audience: 'attendance-app',
    });
  } catch (error) {
    throw new Error(`Invalid token: ${error.message}`);
  }
}

/**
 * Extract token from Authorization header
 */
function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    throw new Error('Invalid authorization header format. Expected: Bearer <token>');
  }

  return parts[1];
}

/**
 * Authentication middleware
 */
function authenticate(req, res, next) {
  try {
    const token = extractToken(req);
    
    if (!token) {
      return res.status(401).json({
        error: 'Access denied. No token provided.',
        code: 'NO_TOKEN',
        timestamp: new Date().toISOString(),
      });
    }

    const decoded = verifyToken(token);
    
    // Find user (in production, this would query the database)
    const user = MOCK_USERS.find(u => u.id === decoded.userId);
    if (!user) {
      return res.status(401).json({
        error: 'Access denied. User not found.',
        code: 'USER_NOT_FOUND',
        timestamp: new Date().toISOString(),
      });
    }

    // Add user info to request
    req.user = {
      ...user,
      tokenData: decoded,
    };

    // Log successful authentication
    logger.debug('User authenticated successfully', {
      userId: user.id,
      email: user.email,
      role: user.role,
      requestId: req.requestId,
    });

    next();
  } catch (error) {
    logger.warn('Authentication failed', {
      error: error.message,
      requestId: req.requestId,
      ip: req.ip,
    });

    return res.status(401).json({
      error: 'Access denied. Invalid token.',
      code: 'INVALID_TOKEN',
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Role-based authorization middleware
 */
function authorize(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Access denied. Authentication required.',
        code: 'NOT_AUTHENTICATED',
        timestamp: new Date().toISOString(),
      });
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      logger.warn('Authorization failed', {
        userId: req.user.id,
        userRole: req.user.role,
        requiredRoles: allowedRoles,
        requestId: req.requestId,
      });

      return res.status(403).json({
        error: 'Access denied. Insufficient permissions.',
        code: 'INSUFFICIENT_PERMISSIONS',
        requiredRoles: allowedRoles,
        userRole: req.user.role,
        timestamp: new Date().toISOString(),
      });
    }

    next();
  };
}

/**
 * Optional authentication middleware (doesn't fail if no token)
 */
function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded = verifyToken(token);
      const user = MOCK_USERS.find(u => u.id === decoded.userId);
      if (user) {
        req.user = { ...user, tokenData: decoded };
      }
    }
  } catch (error) {
    // Ignore errors for optional auth
    logger.debug('Optional auth failed', { error: error.message });
  }
  next();
}

module.exports = {
  authenticate,
  authorize,
  optionalAuth,
  generateToken,
  generateRefreshToken,
  verifyToken,
  MOCK_USERS, // Export for auth routes
};