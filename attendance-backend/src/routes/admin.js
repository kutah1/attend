const express = require('express');
const AuthService = require('../middleware/auth');
const SupabaseService = require('../services/SupabaseService');
const { apiRateLimit } = require('../middleware/security');
const { body, validationResult, param } = require('express-validator');
const debug = require('debug')('attendance:admin-routes');

const router = express.Router();
const authService = new AuthService();
const supabaseService = new SupabaseService();

/**
 * Admin API routes for school management and analytics
 * Requires service role access for most operations
 */

// Apply rate limiting
router.use(apiRateLimit);

// Middleware to handle validation results
const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    next();
};

/**
 * Get all schools with usage statistics
 */
router.get('/schools', async (req, res) => {
  try {
    const schools = await supabaseService.getAllSchoolsUsage();
    
    res.json({
      success: true,
      data: schools,
      count: schools.length
    });
    
  } catch (error) {
    debug('Error fetching schools:', error);
    res.status(500).json({
      error: 'Failed to fetch schools',
      code: 'FETCH_SCHOOLS_ERROR',
      details: error.message
    });
  }
});

/**
 * Get specific school details and usage
 */
router.get('/schools/:schoolId', [
    param('schoolId').isUUID().withMessage('Invalid school ID format'),
    handleValidationErrors
], async (req, res) => {
  try {
    const { schoolId } = req.params;
    
    const [school, usage] = await Promise.all([
      supabaseService.getSchool(schoolId),
      supabaseService.getSchoolUsage(schoolId)
    ]);
    
    if (!school) {
        return res.status(404).json({
            error: 'School not found',
            code: 'SCHOOL_NOT_FOUND'
        });
    }

    res.json({
      success: true,
      data: {
        ...school,
        usage
      }
    });
    
  } catch (error) {
    debug('Error fetching school:', error);
    
    if (error.message.includes('not found')) {
      return res.status(404).json({
        error: 'School not found',
        code: 'SCHOOL_NOT_FOUND'
      });
    }
    
    res.status(500).json({
      error: 'Failed to fetch school',
      code: 'FETCH_SCHOOL_ERROR',
      details: error.message
    });
  }
});

/**
 * Create new school
 */
router.post('/schools', [
    body('name').trim().notEmpty().withMessage('School name is required').isLength({ max: 100 }),
    body('region').optional().trim(),
    body('isPaid').isBoolean().toBoolean(),
    body('trialDays').optional().isInt({ min: 1, max: 365 }).toInt(),
    handleValidationErrors
], async (req, res) => {
  try {
    const { name, region, isPaid, trialDays } = req.body;
    
    // Calculate trial expiry
    let trialExpiresAt = null;
    if (!isPaid) {
      const days = trialDays || 14;
      trialExpiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    }
    
    const schoolData = {
      name,
      region: region || null,
      isPaid,
      trialExpiresAt
    };
    
    const school = await supabaseService.createSchool(schoolData);
    
    res.status(201).json({
      success: true,
      data: school,
      message: 'School created successfully'
    });
    
  } catch (error) {
    debug('Error creating school:', error);
    
    if (error.message.includes('duplicate') || error.message.includes('unique')) {
      return res.status(409).json({
        error: 'School name already exists',
        code: 'SCHOOL_NAME_EXISTS'
      });
    }
    
    res.status(500).json({
      error: 'Failed to create school',
      code: 'CREATE_SCHOOL_ERROR',
      details: error.message
    });
  }
});

/**
 * Update school status (trial extension, payment status)
 */
router.put('/schools/:schoolId', [
    param('schoolId').isUUID(),
    body('isPaid').optional().isBoolean(),
    body('trialExpiresAt').optional({ nullable: true }).isISO8601(),
    body('statusReason').optional({ nullable: true }).trim(),
    handleValidationErrors
], async (req, res) => {
  try {
    const { schoolId } = req.params;
    const { isPaid, trialExpiresAt, statusReason } = req.body;
    
    const updates = {};
    
    // Update payment status
    if (typeof isPaid === 'boolean') {
      updates.is_legit_customer = isPaid;
      
      // If marked as paid, clear trial expiry
      if (isPaid) {
        updates.trial_expires_at = null;
      }
    }
    
    // Update trial expiry
    if (trialExpiresAt !== undefined) {
        updates.trial_expires_at = trialExpiresAt;
    }
    
    // Update status reason
    if (statusReason !== undefined) {
      updates.status_reason = statusReason;
    }
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: 'No valid updates provided',
        code: 'NO_UPDATES'
      });
    }
    
    const school = await supabaseService.updateSchoolStatus(schoolId, updates);
    
    res.json({
      success: true,
      data: school,
      message: 'School updated successfully'
    });
    
  } catch (error) {
    debug('Error updating school:', error);
    
    if (error.message.includes('not found')) {
      return res.status(404).json({
        error: 'School not found',
        code: 'SCHOOL_NOT_FOUND'
      });
    }
    
    res.status(500).json({
      error: 'Failed to update school',
      code: 'UPDATE_SCHOOL_ERROR',
      details: error.message
    });
  }
});

/**
 * Extend trial for a school
 */
router.post('/schools/:schoolId/extend-trial', [
    param('schoolId').isUUID(),
    body('days').isInt({ min: 1, max: 365 }).toInt(),
    handleValidationErrors
], async (req, res) => {
  try {
    const { schoolId } = req.params;
    const { days } = req.body;
    
    // Get current school data
    const school = await supabaseService.getSchool(schoolId);
    
    if (!school) {
        return res.status(404).json({ error: 'School not found', code: 'SCHOOL_NOT_FOUND' });
    }

    if (school.is_legit_customer) {
      return res.status(400).json({
        error: 'Cannot extend trial for paid customers',
        code: 'ALREADY_PAID_CUSTOMER'
      });
    }
    
    // Calculate new expiry date
    const currentExpiry = school.trial_expires_at ? new Date(school.trial_expires_at) : new Date();
    const newExpiry = new Date(Math.max(currentExpiry.getTime(), Date.now()) + days * 24 * 60 * 60 * 1000);
    
    const updates = {
      trial_expires_at: newExpiry.toISOString(),
      status_reason: `Trial extended by ${days} days`
    };
    
    const updatedSchool = await supabaseService.updateSchoolStatus(schoolId, updates);
    
    res.json({
      success: true,
      data: updatedSchool,
      message: `Trial extended by ${days} days until ${newExpiry.toDateString()}`
    });
    
  } catch (error) {
    debug('Error extending trial:', error);
    
    if (error.message.includes('not found')) {
      return res.status(404).json({
        error: 'School not found',
        code: 'SCHOOL_NOT_FOUND'
      });
    }
    
    res.status(500).json({
      error: 'Failed to extend trial',
      code: 'EXTEND_TRIAL_ERROR',
      details: error.message
    });
  }
});

/**
 * Create admin user for a school
 */
router.post('/schools/:schoolId/admin', [
    param('schoolId').isUUID(),
    body('email').isEmail().normalizeEmail(),
    body('password').optional().isStrongPassword(),
    body('fullName').optional().trim(),
    handleValidationErrors
], async (req, res) => {
  try {
    const { schoolId } = req.params;
    const { email, password, fullName } = req.body;
    
    // Generate password if not provided
    const userPassword = password || authService.generatePassword();
    
    // Verify school exists
    const school = await supabaseService.getSchool(schoolId);
    if (!school) {
        return res.status(404).json({ error: 'School not found', code: 'SCHOOL_NOT_FOUND' });
    }
    
    // Create admin user
    const result = await authService.createSchoolAdmin(schoolId, {
      email,
      password: userPassword,
      fullName
    });
    
    res.status(201).json({
      success: true,
      data: {
        user: {
          id: result.user.id,
          email: result.user.email,
          schoolId,
          role: 'admin'
        },
        temporaryPassword: !password ? userPassword : undefined
      },
      message: 'Admin user created successfully'
    });
    
  } catch (error) {
    debug('Error creating admin user:', error);
    
    if (error.message.includes('not found')) {
      return res.status(404).json({
        error: 'School not found',
        code: 'SCHOOL_NOT_FOUND'
      });
    }
    
    if (error.message.includes('already registered') || error.message.includes('duplicate')) {
      return res.status(409).json({
        error: 'Email already registered',
        code: 'EMAIL_EXISTS'
      });
    }
    
    res.status(500).json({
      error: 'Failed to create admin user',
      code: 'CREATE_ADMIN_ERROR',
      details: error.message
    });
  }
});

/**
 * Get system statistics
 */
router.get('/stats', async (req, res) => {
  try {
    const schools = await supabaseService.getAllSchoolsUsage();
    
    const stats = {
      totalSchools: schools.length,
      paidCustomers: schools.filter(s => s.is_legit_customer).length,
      activeTrials: schools.filter(s => !s.is_legit_customer && s.access_status === 'trial_active').length,
      expiredTrials: schools.filter(s => s.access_status === 'trial_expired').length,
      totalStudents: schools.reduce((sum, s) => sum + (s.total_students || 0), 0),
      totalAttendanceRecords: schools.reduce((sum, s) => sum + (s.attendance_records_30d || 0), 0),
      lastUpdated: new Date().toISOString()
    };
    
    res.json({
      success: true,
      data: stats
    });
    
  } catch (error) {
    debug('Error fetching stats:', error);
    res.status(500).json({
      error: 'Failed to fetch statistics',
      code: 'FETCH_STATS_ERROR',
      details: error.message
    });
  }
});

/**
 * Test Supabase connection
 */
router.get('/test-connection', async (req, res) => {
  try {
    const result = await supabaseService.testConnection();
    
    res.json({
      success: true,
      data: result,
      message: 'Connection test completed'
    });
    
  } catch (error) {
    debug('Connection test failed:', error);
    res.status(500).json({
      error: 'Connection test failed',
      code: 'CONNECTION_TEST_ERROR',
      details: error.message
    });
  }
});

module.exports = router;
