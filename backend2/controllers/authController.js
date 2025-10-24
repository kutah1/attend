import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { getDbConnection } from '../config/db.js';
import Teacher from '../models/Teacher.js';
import School from '../models/School.js';
import { v4 as uuidv4 } from 'uuid';
import AuditLog from '../models/AuditLog.js';

const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

export const login = async (req, res) => {
  let db;
  try {
    console.log('Login attempt:', req.body.teacher_code);
    const { teacher_code, password } = req.body;
    
    if (!teacher_code || !password) {
      console.log('Login failed: Teacher code and password are required');
      return res.status(400).json({ message: 'Teacher code and password are required' });
    }
    
    db = await getDbConnection();
    
    const teacher = await db.get(`
      SELECT * FROM teachers_local WHERE teacher_code = ? AND is_deleted = 0
    `, [teacher_code]);
    
    console.log('Teacher found:', teacher ? 'Yes' : 'No');
    
    if (!teacher) {
      console.log('Login failed: User not found with teacher_code', username);
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const isPasswordValid = await bcrypt.compare(password, teacher.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    console.log('Login successful for user:', teacher.first_name + ' ' + teacher.last_name);
    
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
      SELECT id, email, first_name || ' ' || last_name AS full_name, role, teacher_code, school_id 
      FROM teachers_local WHERE id = ?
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
    
    // Basic validation - frontend handles password requirements
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    
    db = await getDbConnection();
    
    const teacher = await db.get(`SELECT * FROM teachers_local WHERE id = ?`, [req.user.id]);
    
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
      UPDATE teachers_local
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

    const teacher = await db.get('SELECT * FROM teachers_local WHERE email = ?', [email]);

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
      'UPDATE teachers_local SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?',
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

export const createHeadteacher = async (req, res) => {
  let db;
  try {
    console.log('Received request body:', req.body);
    
    const { 
      first_name, 
      last_name, 
      email, 
      password,
      school: {
        name: schoolName,
        slug: schoolSlug,
        plan_code
      }
    } = req.body;

    // Log values for debugging
    console.log('Parsed values:', {
      first_name,
      last_name,
      email,
      schoolName,
      schoolSlug,
      plan_code
    });

    console.log('Received registration request:', {
      first_name,
      last_name,
      email,
      school: { name: schoolName, slug: schoolSlug, plan_code }
    });

    // Validate required fields - frontend handles format validation
    if (!first_name || !last_name || !email || !password || !schoolName) {
      console.log('Missing required fields');
      return res.status(400).json({ 
        message: 'First name, last name, email, password and school name are required' 
      });
    }

    // Check if email already exists
    const existingTeacher = await Teacher.findByEmail(email);
    if (existingTeacher) {
      console.log('Email already exists:', email);
      return res.status(409).json({
        message: 'Email already registered'
      });
    }

    // Check if school name already exists
    const existingSchool = await School.findByName(schoolName);
    if (existingSchool) {
      console.log('School name already exists:', schoolName);
      return res.status(409).json({
        message: 'School name already exists'
      });
    }

    db = await getDbConnection();

      // Start a transaction
      await db.run('BEGIN TRANSACTION');

      try {
        console.log('Starting transaction for school and headteacher creation');

        // Create the school first
        const school = await School.create({
          name: schoolName,
          slug: schoolSlug, // Will be auto-generated if not provided
          plan_code: plan_code || 'FREE'
        });

        console.log('School created:', school);

        // Generate a unique teacher_code
        const teacher_code = `HT${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
        console.log('Generated teacher code:', teacher_code);

        // Hash the password
        const salt = await bcrypt.genSalt(10);
        const password_hash = await bcrypt.hash(password, salt);
        console.log('Password hashed successfully');

        // Create the headteacher
        const headteacher = await Teacher.create({
          first_name,
          last_name,
          email,
          teacher_code,
          school_id: school.id,
          password_hash, // Include password hash in initial creation
          role: 'headteacher',
          approved: 1 // Automatically approve headteachers
        });

        console.log('Headteacher created:', headteacher);      // Log the creation of school and headteacher
      try {
        await AuditLog.log({
          school_id: school.id,
          actor: 'system',
          action: 'CREATE_HEADTEACHER_AND_SCHOOL',
          details: JSON.stringify({
            school_name: school.name,
            headteacher_name: `${headteacher.first_name} ${headteacher.last_name}`
          })
        });
      } catch (auditError) {
        // Log the error but don't fail the registration
        console.error('Error creating audit log:', auditError);
      }

      // Commit the transaction
      await db.run('COMMIT');

      // Generate JWT token for immediate login
      const payload = {
        id: headteacher.id,
        role: headteacher.role,
        school_id: headteacher.school_id,
        teacher_code: headteacher.teacher_code
      };
      
      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

      res.status(201).json({
        message: 'Headteacher and school created successfully',
        school: {
          id: school.id,
          name: school.name,
          slug: school.slug,
          plan_code: school.plan_code
        },
        headteacher: {
          id: headteacher.id,
          teacher_code: headteacher.teacher_code, // Important for login
          first_name: headteacher.first_name,
          last_name: headteacher.last_name,
          email: headteacher.email,
          role: headteacher.role,
          approved: headteacher.approved
        },
        token
      });
    } catch (error) {
      await db.run('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('Create headteacher error:', error);
    
    // Check for specific error types
    if (error.code === 'SQLITE_CONSTRAINT') {
      if (error.message.includes('teachers_local.email')) {
        return res.status(409).json({ message: 'Email already registered' });
      }
      if (error.message.includes('schools_local.name')) {
        return res.status(409).json({ message: 'School name already exists' });
      }
      if (error.message.includes('schools_local.slug')) {
        return res.status(409).json({ message: 'School slug already exists' });
      }
    }

    // Handle validation errors
    if (error.message.includes('Password must be')) {
      return res.status(400).json({ message: error.message });
    }

    // Log unexpected errors with stack trace
    console.error('Unexpected error in createHeadteacher:', error.stack);
    res.status(500).json({ 
      message: 'An error occurred while creating headteacher and school',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    if (db) {
      try {
        await db.close();
      } catch (closeError) {
        console.error('Error closing database connection:', closeError);
      }
    }
  }
};
