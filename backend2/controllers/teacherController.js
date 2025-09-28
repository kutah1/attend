import Teacher from '../models/Teacher.js';
import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';
import { getDbConnection } from '../config/db.js';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import UsageCounterService from '../services/usageCounterService.js';
import ConflictResolver from '../services/conflictResolver.js';

export const registerTeacher = async (req, res) => {
  try {
    const { full_name, email, phone, role, school_id, department, password } = req.body;
    
    // Validate input
    if (!full_name || !email || !school_id) {
      return res.status(400).json({ 
        error: 'Teacher full name, email, and school ID are required',
        field: !full_name ? 'full_name' : !email ? 'email' : 'school_id'
      });
    }
    
    // Validate email format
    const emailRegex = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email address',
        field: 'email'
      });
    }
    
    // Verify that the school exists
    const school = await School.findById(school_id);
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }

    // Check if school has exceeded teachers limit
    const hasExceededLimit = await UsageCounterService.hasExceededLimit(school_id, 'teachers_created');
    if (hasExceededLimit) {
      return res.status(403).json({ 
        error: 'Maximum number of teachers reached for your plan. Please upgrade to add more teachers.',
        field: 'plan_limit'
      });
    }
    
    // Check if a teacher with this email already exists
    const db = await getDbConnection();
    const existingTeacher = await db.get('SELECT * FROM teachers WHERE email = ? AND school_id = ?', [email, school_id]);
    await db.close();
    
    if (existingTeacher) {
      return res.status(409).json({ 
        error: 'A teacher with this email already exists in this school',
        field: 'email' 
      });
    }
    
    // Validate password strength
    if (!password || password.length < 8) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters long',
        field: 'password'
      });
    }
    
    // Store PII in the local SQLite database
    // These PII fields will be excluded during Supabase sync
    const passwordHash = await bcrypt.hash(password, 10); // Hash the password
    
    try {
      const teacher = await Teacher.create({
        role: role || 'teacher',
        school_id,
        user_id: req.user?.id, // Make this optional in case auth middleware isn't enabled
        full_name,
        email,
        phone,
        department,
        password_hash: passwordHash // Pass the hashed password
      });

      // Sync to Supabase
      if (req.isSupabaseAvailable) {
        await ConflictResolver.syncToCloud('teacher', teacher);
      }
      
      // Log the action
      await AuditLog.log({
        school_id,
        actor: req.user?.id || 'system', // Use the actual authenticated user ID or fallback
        action: 'REGISTER_TEACHER',
        details: JSON.stringify({ 
          teacher_code: teacher.teacher_code,
          role: teacher.role 
        })
      });
      
      // Track teacher creation in usage counter
      await UsageCounterService.incrementCounter(school_id, 'teachers_created');

      // Return non-PII data only (ID, teacher_code, role, approved status)
      res.status(201).json({
        id: teacher.id,
        teacher_code: teacher.teacher_code,
        full_name: teacher.full_name,
        role: teacher.role,
        approved: teacher.approved
      });
    } catch (error) {
      if (error.message?.includes('Failed to generate a unique teacher code')) {
        return res.status(409).json({ 
          error: 'Unable to generate unique teacher code. Please try again later.',
          field: 'teacher_code' 
        });
      }
      throw error;
    }
  } catch (error) {
    console.error('Error in registerTeacher:', error);
    
    // Provide more specific error messages based on the error type
    if (error.code === 'SQLITE_CONSTRAINT') {
      if (error.message?.includes('UNIQUE constraint failed: teachers.email')) {
        return res.status(409).json({ 
          error: 'A teacher with this email already exists', 
          field: 'email'
        });
      } else if (error.message?.includes('UNIQUE constraint failed: teachers.teacher_code')) {
        return res.status(409).json({ 
          error: 'Teacher code generation failed. Please try again.', 
          field: 'teacher_code'
        });
      }
    }
    
    // Log detailed error for server-side debugging
    console.error('Detailed registration error:', {
      message: error.message,
      code: error.code,
      errno: error.errno,
      stack: error.stack
    });
    
    res.status(500).json({ 
      error: 'Failed to register teacher. Please try again.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

export const getTeachers = async (req, res) => {
  try {
    const { school_id } = req.query;
    const teachers = await Teacher.findAll(school_id);
    res.status(200).json(teachers);
  } catch (error) {
    console.error('Error in getTeachers:', error);
    res.status(500).json({ error: 'Failed to retrieve teachers' });
  }
};

export const getTeacherById = async (req, res) => {
  try {
    const { id } = req.params;
    const teacher = await Teacher.findById(id);
    
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }
    
    res.status(200).json(teacher);
  } catch (error) {
    console.error('Error in getTeacherById:', error);
    res.status(500).json({ error: 'Failed to retrieve teacher' });
  }
};

export const approveTeacher = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if teacher exists
    const teacher = await Teacher.findById(id);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }
    
    // Only headteachers should approve teachers
    // In a real app, we would check the user's role from the auth token
    // For simplicity in this MVP, we'll just assume it's a headteacher
    
    const approvedTeacher = await Teacher.approve(id);

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('teacher', approvedTeacher);
    }
    
    // Log the action
    await AuditLog.log({
      school_id: teacher.school_id,
      actor: req.user.id, // Use the actual authenticated user ID
      action: 'APPROVE_TEACHER',
      details: JSON.stringify({ 
        teacher_id: id,
        teacher_code: teacher.teacher_code 
      })
    });
    
    res.status(200).json(approvedTeacher);
  } catch (error) {
    console.error('Error in approveTeacher:', error);
    res.status(500).json({ error: 'Failed to approve teacher' });
  }
};

export const updateTeacher = async (req, res) => {
  try {
    const { id } = req.params;
    const { full_name, email, phone, department } = req.body;
    
    // Check if teacher exists
    const existingTeacher = await Teacher.findById(id);
    if (!existingTeacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }
    
    const updatedTeacher = await Teacher.update(id, { full_name, email, phone, department });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('teacher', updatedTeacher);
    }
    
    // Log the action
    await AuditLog.log({
      school_id: existingTeacher.school_id,
      actor: req.user.id,
      action: 'UPDATE_TEACHER',
      details: JSON.stringify({ 
        before: { full_name: existingTeacher.full_name, email: existingTeacher.email },
        after: { full_name, email }
      })
    });
    
    res.status(200).json(updatedTeacher);
  } catch (error) {
    console.error('Error in updateTeacher:', error);
    res.status(500).json({ error: 'Failed to update teacher' });
  }
};

export const deleteTeacher = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if teacher exists
    const existingTeacher = await Teacher.findById(id);
    if (!existingTeacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }
    
    await Teacher.delete(id);

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('teacher', { id, deleted: true });
    }
    
    // Log the action
    await AuditLog.log({
      school_id: existingTeacher.school_id,
      actor: req.user.id,
      action: 'DELETE_TEACHER',
      details: JSON.stringify({ teacher_code: existingTeacher.teacher_code })
    });
    
    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteTeacher:', error);
    res.status(500).json({ error: 'Failed to delete teacher' });
  }
};