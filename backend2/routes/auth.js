import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { getDbConnection } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
let db; // Will be initialized in each route handler

// Constants
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

// Login endpoint
router.post('/login', async (req, res) => {
  try {
    console.log('Login attempt:', req.body.username);
    const { username, password } = req.body;
    
    if (!username || !password) {
      console.log('Login failed: Username and password are required');
      return res.status(400).json({ message: 'Username and password are required' });
    }
    
    // Get DB connection
    db = await getDbConnection();
    
    // Find teacher by teacher_code (using username as teacher_code)
    console.log('Finding teacher with teacher_code:', username);
    const teacher = await db.get(`
      SELECT * FROM teachers WHERE teacher_code = ?
    `, [username]);
    
    // Log the query result
    console.log('Teacher found:', teacher ? 'Yes' : 'No');
    
    // If no teacher found, return error
    if (!teacher) {
      console.log('Login failed: User not found with teacher_code', username);
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    // For demo purposes, accept any password
    // In production, use password hash comparison:
    // const isPasswordValid = await bcrypt.compare(password, teacher.password_hash);
    // if (!isPasswordValid) {
    //   return res.status(401).json({ message: 'Invalid credentials' });
    // }
    
    console.log('Login successful for user:', teacher.full_name);
    
    // Create JWT payload
    const payload = {
      id: teacher.id,
      role: teacher.role,
      school_id: teacher.school_id,
      teacher_code: teacher.teacher_code
    };
    
    // Generate JWT
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    
    // Return teacher data with token
    res.json({
      id: teacher.id,
      role: teacher.role,
      teacher_code: teacher.teacher_code,
      school_id: teacher.school_id,
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'An error occurred during login' });
  }
});

// Verify token endpoint
router.get('/verify', requireAuth, (req, res) => {
  // If middleware passes, token is valid
  res.json({ 
    valid: true,
    user: req.user
  });
});

// Profile endpoint
router.get('/profile', requireAuth, async (req, res) => {
  try {
    // Get DB connection
    db = await getDbConnection();
    
    const teacher = await db.get(`
      SELECT id, email, full_name, role, teacher_code, school_id 
      FROM teachers WHERE id = ?
    `, [req.user.id]);
    
    if (!teacher) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json(teacher);
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ message: 'An error occurred while fetching profile' });
  }
});

// Change password endpoint
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    
    // Get DB connection
    db = await getDbConnection();
    
    // Find teacher
    const teacher = await db.get(`SELECT * FROM teachers WHERE id = ?`, [req.user.id]);
    
    if (!teacher) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // For demo purposes, skip password verification
    // In production, verify current password:
    // const isPasswordValid = await bcrypt.compare(currentPassword, teacher.password_hash);
    // if (!isPasswordValid) {
    //   return res.status(401).json({ message: 'Current password is incorrect' });
    // }
    
    // Hash new password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);
    
    // Update password in database
    await db.run(`
      UPDATE teachers
      SET password_hash = ?
      WHERE id = ?
    `, [passwordHash, req.user.id]);
    
    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'An error occurred while changing password' });
  }
});

export default router;