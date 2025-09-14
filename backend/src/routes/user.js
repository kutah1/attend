const express = require('express');
const { body, validationResult, param } = require('express-validator');
const { authenticate, authorize } = require('../middleware/auth');
const databaseConfig = require('../config/database');
const User = require('../entities/User');
const bcrypt = require('bcryptjs');

const router = express.Router();

// All user management routes require authentication and headteacher role
router.use(authenticate);  // First authenticate the user
router.use(authorize(['headteacher']));  // Then check for headteacher role

// Create a new teacher
router.post('/', [
  body('email')
    .trim()
    .isEmail().withMessage('Must be a valid email address')
    .normalizeEmail(),
  body('full_name')
    .trim()
    .notEmpty().withMessage('Full name is required')
    .escape(),
  body('password')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters long')
    .matches(/\d/).withMessage('Password must contain at least one number')
    .matches(/[a-zA-Z]/).withMessage('Password must contain at least one letter'),
  body('role')
    .optional()
    .isIn(['teacher', 'headteacher']).withMessage('Role must be either teacher or headteacher')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }
    const { email, full_name, password, role } = req.body;
    const localDb = databaseConfig.getLocalConnection();
    const userRepository = localDb.getRepository(User);
    const existing = await userRepository.findOne({ where: { email: email.toLowerCase() } });
    if (existing) {
      return res.status(409).json({
        error: 'User already exists',
        code: 'USER_EXISTS',
        timestamp: new Date().toISOString()
      });
    }
    const password_hash = await bcrypt.hash(password, 10);
    const user = userRepository.create({
      email: email.toLowerCase(),
      full_name,
      password_hash,
      role: role || 'teacher',
      is_active: true
    });
    
    await userRepository.save(user);
    res.status(201).json({
      message: 'User created successfully',
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        is_active: user.is_active
      },
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Error creating user:', err);
    res.status(500).json({
      error: 'Failed to create user',
      code: 'CREATE_USER_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

// List all users
router.get('/', async (req, res) => {
  try {
    const localDb = databaseConfig.getLocalConnection();
    const userRepository = localDb.getRepository(User);
    const users = await userRepository.find({
      select: ['id', 'email', 'full_name', 'role', 'is_active', 'created_at', 'updated_at']
    });
    
    res.json({
      users: users.map(user => ({
        ...user,
        created_at: user.created_at?.toISOString(),
        updated_at: user.updated_at?.toISOString()
      })),
      count: users.length,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({
      error: 'Failed to fetch users',
      code: 'FETCH_USERS_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

// Get a user by ID
router.get('/:id', [
  param('id').isInt().withMessage('User ID must be an integer')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const localDb = databaseConfig.getLocalConnection();
    const userRepository = localDb.getRepository(User);
    const userId = parseInt(req.params.id);
    
    const user = await userRepository.findOne({
      where: { id: userId },
      select: ['id', 'email', 'full_name', 'role', 'is_active', 'created_at', 'updated_at']
    });

    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        code: 'USER_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    res.json({
      user: {
        ...user,
        created_at: user.created_at?.toISOString(),
        updated_at: user.updated_at?.toISOString()
      },
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Error fetching user:', err);
    res.status(500).json({
      error: 'Failed to fetch user',
      code: 'FETCH_USER_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

// Update a user
router.put('/:id', [
  param('id').isInt().withMessage('User ID must be an integer'),
  body('full_name').optional().trim().notEmpty().withMessage('Full name cannot be empty'),
  body('role').optional().isIn(['teacher', 'headteacher']).withMessage('Role must be either teacher or headteacher'),
  body('is_active').optional().isBoolean().withMessage('is_active must be a boolean')
], async (req, res) => {
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const localDb = databaseConfig.getLocalConnection();
    const userRepository = localDb.getRepository(User);
    const userId = parseInt(req.params.id);

    // Check if user exists
    const user = await userRepository.findOne({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        code: 'USER_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    // Create updates object with only the fields that are provided
    const updates = {};

    // Handle full_name update
    if (typeof req.body.full_name === 'string') {
      const trimmedName = req.body.full_name.trim();
      if (trimmedName) {
        updates.full_name = trimmedName;
      }
    }

    // Handle role update
    if (req.body.role) {
      // If changing from headteacher to teacher, check if they're the last headteacher
      if (user.role === 'headteacher' && req.body.role === 'teacher') {
        const activeHeadteachers = await userRepository.count({
          where: { role: 'headteacher', is_active: true }
        });
        if (activeHeadteachers <= 1) {
          return res.status(400).json({
            error: 'Cannot change role of the last active headteacher',
            code: 'LAST_HEADTEACHER_ROLE',
            timestamp: new Date().toISOString()
          });
        }
      }
      updates.role = req.body.role;
    }

    // Handle is_active update
    if (typeof req.body.is_active === 'boolean') {
      // Prevent deactivating the last active headteacher
      if (req.body.is_active === false && user.role === 'headteacher') {
        const activeHeadteachers = await userRepository.count({
          where: { role: 'headteacher', is_active: true }
        });
        if (activeHeadteachers <= 1) {
          return res.status(400).json({
            error: 'Cannot deactivate the last active headteacher',
            code: 'LAST_ACTIVE_HEADTEACHER',
            timestamp: new Date().toISOString()
          });
        }
      }
      updates.is_active = req.body.is_active;
    }

    // If no valid updates provided, return error
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: 'No valid updates provided',
        code: 'NO_UPDATES',
        timestamp: new Date().toISOString()
      });
    }

    // Apply updates and save
    Object.assign(user, updates);
    const updatedUser = await userRepository.save(user);

    // Send response
    res.json({
      message: 'User updated successfully',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        full_name: updatedUser.full_name,
        role: updatedUser.role,
        is_active: updatedUser.is_active
      },
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Error updating user:', err);
    res.status(500).json({
      error: 'Failed to update user',
      code: 'UPDATE_USER_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

// Delete a user
router.delete('/:id', [
  param('id').isInt().withMessage('User ID must be an integer')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const localDb = databaseConfig.getLocalConnection();
    const userRepository = localDb.getRepository(User);
    const userId = parseInt(req.params.id);

    // Check if user exists
    const user = await userRepository.findOne({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        code: 'USER_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    // Load user with relations to check dependencies
    const userWithRelations = await userRepository.findOne({
      where: { id: userId },
      relations: ['classes']
    });

    // Prevent deleting the last active headteacher
    if (user.role === 'headteacher' && user.is_active) {
      const activeHeadteachers = await userRepository.count({
        where: { role: 'headteacher', is_active: true }
      });
      if (activeHeadteachers <= 1) {
        return res.status(400).json({
          error: 'Cannot delete the last active headteacher',
          code: 'LAST_ACTIVE_HEADTEACHER',
          timestamp: new Date().toISOString()
        });
      }
    }

    // Check if teacher has any assigned classes
    if (userWithRelations.classes && userWithRelations.classes.length > 0) {
      return res.status(400).json({
        error: 'Cannot delete user with assigned classes. Please reassign or remove their classes first.',
        code: 'USER_HAS_CLASSES',
        timestamp: new Date().toISOString()
      });
    }

    // Instead of hard delete, perform a soft delete by deactivating the user
    user.is_active = false;
    await userRepository.save(user);
    
    res.json({
      message: 'User deleted successfully',
      id: userId,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Error deleting user:', err);
    res.status(500).json({
      error: 'Failed to delete user',
      code: 'DELETE_USER_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;
