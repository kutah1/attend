const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');
const config = require('../config');
const BruteForceProtection = require('../services/BruteForceProtection');
const ApiKeyService = require('../services/ApiKeyService');
const RequestSigning = require('../services/RequestSigning');
const debug = require('debug')('attendance:auth-service');
const crypto = require('crypto');

/**
 * Authentication middleware and helpers
 * Handles JWT verification, school_id extraction, session validation,
 * and request signing verification
 */
class AuthService {
  constructor() {
    if (!config.supabase.url || !config.supabase.serviceRoleKey) {
        throw new Error('Supabase URL and service role key are required.');
    }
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
    
    this.bruteForceProtection = new BruteForceProtection();
    this.apiKeyService = null; // Will be initialized with database
    this.requestSigning = new RequestSigning();
  }

  /**
   * Initialize services
   */
  async initialize(db) {
    await this.bruteForceProtection.initialize();
    this.apiKeyService = new ApiKeyService(db);
    await this.apiKeyService.initialize();
    debug('AuthService initialized.');
  }

  /**
   * Express middleware to verify JWT token or API key
   */
  verifyToken = async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader) {
        return res.status(401).json({
          error: 'Missing Authorization header',
          code: 'MISSING_AUTH'
        });
      }

      // Check if it's an API key
      if (authHeader.startsWith('ApiKey ')) {
        return this.handleApiKeyAuth(req, res, next);
      }

      // JWT Token validation
      if (authHeader.startsWith('Bearer ')) {
        return this.handleJwtAuth(req, res, next);
      }

      return res.status(401).json({
        error: 'Invalid Authorization header format',
        code: 'INVALID_AUTH_FORMAT'
      });
      
    } catch (error) {
      debug('Auth middleware error:', error);
      return res.status(500).json({
        error: 'Authentication service error',
        code: 'AUTH_SERVICE_ERROR'
      });
    }
  };

  handleApiKeyAuth = async (req, res, next) => {
    const apiKey = req.headers.authorization.substring(7);
    const validation = await this.apiKeyService.validateApiKey(apiKey);
    
    if (!validation.isValid) {
      return res.status(401).json({
        error: 'Invalid API key',
        code: validation.reason
      });
    }

    // Verify request signature for API key requests
    const timestamp = req.headers['x-timestamp'];
    const signature = req.headers['x-signature'];

    if (!timestamp || !signature) {
      return res.status(401).json({
        error: 'Missing request signature headers',
        code: 'MISSING_SIGNATURE'
      });
    }

    const verification = this.requestSigning.verify(
      validation.secret,
      req.method,
      req.path,
      timestamp,
      signature,
      req.body
    );

    if (!verification.isValid) {
      return res.status(401).json({
        error: 'Invalid request signature',
        code: verification.reason
      });
    }

    req.user = {
      schoolId: validation.schoolId,
      isApiKey: true,
      keyId: validation.keyId
    };
    
    next();
  }

  handleJwtAuth = async (req, res, next) => {
    const token = req.headers.authorization.substring(7); // Remove 'Bearer ' prefix
      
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
  }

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
        debug('Error checking school access:', error);
        return false;
      }
      
      return data === true;
    } catch (error) {
      debug('School access verification failed:', error);
      return false;
    }
  }

  /**
   * Extract school_id from a verified JWT token
   */
  async extractSchoolIdFromVerifiedToken(token) {
    try {
      const { data: { user } } = await this.supabaseAdmin.auth.getUser(token);
      return user?.app_metadata?.school_id || null;
    } catch (error) {
      debug('Error extracting school_id from verified token:', error);
      return null;
    }
  }

  /**
   * Create session for CLI operations
   */
  async createSession(email, password, ip) {
    try {
      // Check for brute force protection
      const isLocked = await this.bruteForceProtection.isLocked(email);
      if (isLocked) {
        throw new Error('ACCOUNT_LOCKED');
      }

      const { data, error } = await this.supabaseAdmin.auth.signInWithPassword({
        email,
        password
      });

      if (error || !data.user) {
        // Record failed attempt
        await this.bruteForceProtection.recordFailedAttempt(email, ip);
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

      // Reset failed attempts on successful login
      await this.bruteForceProtection.resetAttempts(email);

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
      debug('Error getting user from token:', error);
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
    const randomBytes = crypto.randomBytes(length);
    let charIndex = 0;

    // Ensure at least one of each required character type
    const requiredChars = [
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        'abcdefghijklmnopqrstuvwxyz',
        '0123456789',
        '@$!%*?&'
    ];

    for (const requiredSet of requiredChars) {
        password += requiredSet[randomBytes[charIndex++] % requiredSet.length];
    }

    // Fill the rest randomly
    for (let i = requiredChars.length; i < length; i++) {
      password += charset[randomBytes[charIndex++] % charset.length];
    }

    // Shuffle the password to avoid predictable starting characters
    return password.split('').sort(() => crypto.randomInt(-1, 2)).join('');
  }
}

module.exports = AuthService;
