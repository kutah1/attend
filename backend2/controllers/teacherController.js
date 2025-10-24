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
    const { first_name, last_name, teacher_code, role, school_id } = req.body;
    
    // Validate input
    if (!first_name || !last_name || !teacher_code || !school_id) {
      return res.status(400).json({ 
        error: 'Teacher first name, last name, teacher code, and school ID are required',
        field: !first_name ? 'first_name' : !last_name ? 'last_name' : !teacher_code ? 'teacher_code' : 'school_id'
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
    
    // Check if a teacher with this teacher_code already exists in this school
    const existingTeacher = await Teacher.findByTeacherCodeAndSchoolId(teacher_code, school_id);
    
    if (existingTeacher) {
      return res.status(409).json({ 
        error: 'A teacher with this teacher code already exists in this school',
        field: 'teacher_code' 
      });
    }

    const allowedRoles = ['teacher', 'headteacher', 'admin']; // Define allowed roles
    if (role && !allowedRoles.includes(role)) {
      return res.status(400).json({ error: `Invalid role. Allowed values are: ${allowedRoles.join(', ')}` });
    }
    
    try {
      const teacher = await Teacher.create({
        teacher_code,
        school_id,
        first_name,
        last_name,
        role: role || 'teacher',
        approved: 0 // New teachers are unapproved by default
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
          first_name: teacher.first_name,
          last_name: teacher.last_name,
          role: teacher.role 
        })
      });
      
      // Track teacher creation in usage counter
      await UsageCounterService.incrementCounter(school_id, 'teachers_created');

      // Return non-PII data only (ID, teacher_code, first_name, last_name, role, approved status)
      res.status(201).json({
        id: teacher.id,
        teacher_code: teacher.teacher_code,
        first_name: teacher.first_name,
        last_name: teacher.last_name,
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
      if (error.message?.includes('UNIQUE constraint failed: teachers_local.teacher_code')) {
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
    
    // Implement proper role-based access control (RBAC) here.
    // For example, check if req.user.role is 'headteacher' or 'admin'.
    if (!req.user || (req.user.role !== 'headteacher' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can approve teachers.' });
    }
    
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
    const { first_name, last_name, role, approved, is_deleted } = req.body;
    
    const allowedRoles = ['teacher', 'headteacher', 'admin']; // Define allowed roles
    if (role && !allowedRoles.includes(role)) {
      return res.status(400).json({ error: `Invalid role. Allowed values are: ${allowedRoles.join(', ')}` });
    }

    // Check if teacher exists
    const existingTeacher = await Teacher.findById(id);
    if (!existingTeacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }
    
    // Authorization: Only headteachers, admins, or the teacher themselves can update a teacher's profile.
    // Assuming req.user contains the authenticated user's ID and role.
    if (!req.user || (req.user.role !== 'headteacher' && req.user.role !== 'admin' && req.user.id !== id)) {
      return res.status(403).json({ error: "Unauthorized: You do not have permission to update this teacher's profile." });
    }
    
    const updatedTeacher = await Teacher.update(id, { first_name, last_name, role, approved, is_deleted });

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
        before: { first_name: existingTeacher.first_name, last_name: existingTeacher.last_name, role: existingTeacher.role, approved: existingTeacher.approved, is_deleted: existingTeacher.is_deleted },
        after: { first_name, last_name, role, approved, is_deleted }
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
    
    // Authorization: Only headteachers or admins can delete a teacher.
    // Assuming req.user contains the authenticated user's ID and role.
    if (!req.user || (req.user.role !== 'headteacher' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can delete teachers.' });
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