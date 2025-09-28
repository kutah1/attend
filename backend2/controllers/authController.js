import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { getDbConnection } from '../config/db.js';
import Teacher from '../models/Teacher.js';
import { v4 as uuidv4 } from 'uuid';

const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

export const login = async (req, res) => {
  let db;
  try {
    console.log('Login attempt:', req.body.username);
    const { username, password } = req.body;
    
    if (!username || !password) {
      console.log('Login failed: Username and password are required');
      return res.status(400).json({ message: 'Username and password are required' });
    }
    
    db = await getDbConnection();
    
    const teacher = await db.get(`
      SELECT * FROM teachers WHERE teacher_code = ?
    `, [username]);
    
    console.log('Teacher found:', teacher ? 'Yes' : 'No');
    
    if (!teacher) {
      console.log('Login failed: User not found with teacher_code', username);
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const isPasswordValid = await bcrypt.compare(password, teacher.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    console.log('Login successful for user:', teacher.full_name);
    
    const payload = {
      id: teacher.id,
      role: teacher.role,
      school_id: teacher.school_id,
      teacher_code: teacher.teacher_code
    };
    
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    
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
  } finally {
    if (db) await db.close();
  }
};

export const verifyToken = (req, res) => {
  res.json({ 
    valid: true,
    user: req.user
  });
};

export const getProfile = async (req, res) => {
  let db;
  try {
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
  } finally {
    if (db) await db.close();
  }
};

export const changePassword = async (req, res) => {
  let db;
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    
    db = await getDbConnection();
    
    const teacher = await db.get(`SELECT * FROM teachers WHERE id = ?`, [req.user.id]);
    
    if (!teacher) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const isPasswordValid = await bcrypt.compare(currentPassword, teacher.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);
    
    await db.run(`
      UPDATE teachers
      SET password_hash = ?
      WHERE id = ?
    `, [passwordHash, req.user.id]);
    
    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'An error occurred while changing password' });
  } finally {
    if (db) await db.close();
  }
};

export const forgotPassword = async (req, res) => {
  let db;
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    db = await getDbConnection();

    const teacher = await db.get('SELECT * FROM teachers WHERE email = ?', [email]);

    // Always return a generic success message to prevent email enumeration
    if (!teacher) {
      return res.status(200).json({ message: 'If an account with that email exists, a password reset link has been sent.' });
    }

    const resetToken = uuidv4();
    const resetTokenExpires = Date.now() + 3600000; // 1 hour from now

    await Teacher.updateResetToken(teacher.id, resetToken, resetTokenExpires);

    // In a real application, you would send an email here.
    // For now, we'll just log the reset link.
    console.log(`Password reset link for ${email}: /reset-password?token=${resetToken}`);

    res.status(200).json({ message: 'If an account with that email exists, a password reset link has been sent.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'An error occurred during password reset request.' });
  } finally {
    if (db) await db.close();
  }
};

export const resetPassword = async (req, res) => {
  let db;
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({ message: 'Token and new password are required' });
    }

    db = await getDbConnection();

    const teacher = await Teacher.findByResetToken(token);

    if (!teacher || teacher.reset_token_expires < Date.now()) {
      return res.status(400).json({ message: 'Invalid or expired password reset token' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await db.run(
      'UPDATE teachers SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?',
      [passwordHash, teacher.id]
    );

    res.status(200).json({ message: 'Password has been reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'An error occurred during password reset.' });
  } finally {
    if (db) await db.close();
  }
};
