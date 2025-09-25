/**
 * Authentication Middleware
 * 
 * Validates JWT tokens and sets user context
 */

import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';

/**
 * Middleware to verify authentication token
 */
export const requireAuth = (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    const token = authHeader.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ message: 'Authentication token missing' });
    }
    
    // Verify token
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
      next();
    } catch (error) {
      console.error('Token verification failed:', error);
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Middleware to check if user has headteacher role
 */
export const requireHeadteacher = (req, res, next) => {
  if (!req.user || req.user.role !== 'headteacher') {
    return res.status(403).json({ message: 'Access denied. Headteacher role required.' });
  }
  next();
};

/**
 * Middleware to check if user has teacher role
 */
export const requireTeacher = (req, res, next) => {
  if (!req.user || (req.user.role !== 'teacher' && req.user.role !== 'headteacher')) {
    return res.status(403).json({ message: 'Access denied. Teacher role required.' });
  }
  next();
};

/**
 * Middleware to check if user has access to a specific school
 */
export const requireSchoolAccess = (req, res, next) => {
  const schoolId = req.params.schoolId || req.body.school_id;
  
  if (!schoolId) {
    return res.status(400).json({ message: 'School ID is required' });
  }
  
  if (!req.user || req.user.school_id !== schoolId) {
    return res.status(403).json({ message: 'Access denied. You do not have access to this school.' });
  }
  
  next();
};