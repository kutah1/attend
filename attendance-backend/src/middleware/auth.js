const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');
const config = require('../config');

/**
 * Authentication middleware and helpers
 * Handles JWT verification, school_id extraction, and session validation
 */
class AuthService {
  constructor() {
    this.supabaseAdmin = createClient(
      config.supabase.url,
      config.supabase.serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );
  }

  /**
   * Express middleware to verify JWT token
   */
  verifyToken = async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          error: 'Missing or invalid Authorization header',
          code: 'MISSING_TOKEN'
        });
      }

      const token = authHeader.substring(7); // Remove 'Bearer ' prefix
      
      // Verify with Supabase
      const { data: { user }, error } = await this.supabaseAdmin.auth.getUser(token);
      
      if (error || !user) {
        return res.status(401).json({
          error: 'Invalid or expired token',
          code: 'INVALID_TOKEN',
          details: error?.message
        });
      }

      // Extract school_id from app_metadata
      const schoolId = user.app_metadata?.school_id;
      
      if (!schoolId) {
        return res.status(403).json({
          error: 'User not associated with a school',
          code: 'NO_SCHOOL_ACCESS'
        });
      }

      // Verify school access (trial/paid status)
      const hasAccess = await this.verifySchoolAccess(schoolId);
      
      if (!hasAccess) {
        return res.status(403).json({
          error: 'School access suspended or trial expired',
          code: 'SCHOOL_ACCESS_DENIED',
          schoolId
        });
      }

      // Add user and school info to request
      req.user = {
        id: user.id,
        email: user.email,
        schoolId,
        role: user.app_metadata?.role || 'user',
        metadata: user.app_metadata
      };
      
      req.accessToken = token;

      next();
      
    } catch (error) {
      console.error('Auth middleware error:', error);
      return res.status(500).json({
        error: 'Authentication service error',
        code: 'AUTH_SERVICE_ERROR'
      });
    }
  };

  /**
   * Middleware to require admin role
   */
  requireAdmin = (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'AUTH_REQUIRED'
      });
    }

    if (req.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Admin access required',
        code: 'ADMIN_REQUIRED'
      });
    }

    next();
  };

  /**
   * Middleware to require specific school access
   */
  requireSchool = (schoolId) => {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'AUTH_REQUIRED'
        });
      }

      if (req.user.schoolId !== schoolId) {
        return res.status(403).json({
          error: 'School access denied',
          code: 'SCHOOL_ACCESS_DENIED'
        });
      }

      next();
    };
  };

  /**
   * Verify school has access (paid or trial active)
   */
  async verifySchoolAccess(schoolId) {
    try {
      const { data, error } = await this.supabaseAdmin
        .rpc('school_has_access', { school_uuid: schoolId });
      
      if (error) {
        console.error('Error checking school access:', error);
        return false;
      }
      
      return data === true;
    } catch (error) {
      console.error('School access verification failed:', error);
      return false;
    }
  }

  /**
   * Extract school_id from JWT token (standalone function)
   */
  extractSchoolId(token) {
    try {
      // Decode without verification (verification done elsewhere)
      const decoded = jwt.decode(token);
      return decoded?.app_metadata?.school_id || null;
    } catch (error) {
      console.error('Error extracting school_id:', error);
      return null;
    }
  }

  /**
   * Create session for CLI operations
   */
  async createSession(email, password) {
    try {
      const { data, error } = await this.supabaseAdmin.auth.signInWithPassword({
        email,
        password
      });

      if (error || !data.user) {
        throw new Error(error?.message || 'Authentication failed');
      }

      const schoolId = data.user.app_metadata?.school_id;
      
      if (!schoolId) {
        throw new Error('User not associated with a school');
      }

      // Verify access
      const hasAccess = await this.verifySchoolAccess(schoolId);
      
      if (!hasAccess) {
        throw new Error('School access suspended or trial expired');
      }

      return {
        user: {
          id: data.user.id,
          email: data.user.email,
          schoolId,
          role: data.user.app_metadata?.role || 'user'
        },
        session: data.session,
        accessToken: data.session.access_token
      };

    } catch (error) {
      throw new Error(`Session creation failed: ${error.message}`);
    }
  }

  /**
   * Refresh session token
   */
  async refreshSession(refreshToken) {
    try {
      const { data, error } = await this.supabaseAdmin.auth.refreshSession({
        refresh_token: refreshToken
      });

      if (error || !data.session) {
        throw new Error(error?.message || 'Token refresh failed');
      }

      return {
        session: data.session,
        accessToken: data.session.access_token
      };

    } catch (error) {
      throw new Error(`Session refresh failed: ${error.message}`);
    }
  }

  /**
   * Create admin user for a school
   */
  async createSchoolAdmin(schoolId, userData) {
    try {
      const { data, error } = await this.supabaseAdmin.auth.admin.createUser({
        email: userData.email,
        password: userData.password,
        email_confirm: true,
        app_metadata: {
          school_id: schoolId,
          role: 'admin'
        },
        user_metadata: {
          full_name: userData.fullName || userData.email.split('@')[0]
        }
      });

      if (error) {
        throw new Error(error.message);
      }

      return {
        user: data.user,
        temporaryPassword: userData.password
      };

    } catch (error) {
      throw new Error(`Admin user creation failed: ${error.message}`);
    }
  }

  /**
   * Get user info from token
   */
  async getUserFromToken(token) {
    try {
      const { data: { user }, error } = await this.supabaseAdmin.auth.getUser(token);
      
      if (error || !user) {
        return null;
      }

      return {
        id: user.id,
        email: user.email,
        schoolId: user.app_metadata?.school_id,
        role: user.app_metadata?.role || 'user',
        metadata: user.app_metadata,
        lastSignIn: user.last_sign_in_at
      };

    } catch (error) {
      console.error('Error getting user from token:', error);
      return null;
    }
  }

  /**
   * Validate email format
   */
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Validate password strength
   */
  isValidPassword(password) {
    // At least 8 characters, 1 uppercase, 1 lowercase, 1 number
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
    return passwordRegex.test(password);
  }

  /**
   * Generate secure random password
   */
  generatePassword(length = 12) {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@$!%*?&';
    let password = '';
    
    // Ensure at least one of each required character type
    password += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)]; // uppercase
    password += 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]; // lowercase
    password += '0123456789'[Math.floor(Math.random() * 10)]; // number
    password += '@$!%*?&'[Math.floor(Math.random() * 7)]; // special

    // Fill the rest randomly
    for (let i = 4; i < length; i++) {
      password += charset[Math.floor(Math.random() * charset.length)];
    }

    // Shuffle the password
    return password.split('').sort(() => Math.random() - 0.5).join('');
  }
}

module.exports = AuthService;
