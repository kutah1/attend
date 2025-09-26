import Teacher from '../models/Teacher.js';
import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';
import bcrypt from 'bcrypt';

export const registerTeacher = async (req, res) => {
  try {
    const { full_name, email, phone, role, school_id, department, password } = req.body;
    
    // Validate input
    if (!full_name || !email || !school_id) {
      return res.status(400).json({ 
        error: 'Teacher full name, email, and school ID are required' 
      });
    }
    
    // Verify that the school exists
    const school = await School.findById(school_id);
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    // Store PII in the local SQLite database
    // These PII fields will be excluded during Supabase sync
    
    const passwordHash = await bcrypt.hash(password, 10); // Hash the password
    const teacher = await Teacher.create({
      role: role || 'teacher',
      school_id,
      user_id: req.user.id, // Add this line
      full_name,
      email,
      phone,
      department,
      password_hash: passwordHash // Pass the hashed password
    });
    
    // Log the action
    await AuditLog.log({
      school_id,
      actor: req.user.id, // Use the actual authenticated user ID
      action: 'REGISTER_TEACHER',
      details: JSON.stringify({ 
        teacher_code: teacher.teacher_code,
        role: teacher.role 
      })
    });
    
    // Return non-PII data only (ID, teacher_code, role, approved status)
    res.status(201).json({
      id: teacher.id,
      teacher_code: teacher.teacher_code,
      role: teacher.role,
      approved: teacher.approved
    });
  } catch (error) {
    console.error('Error in registerTeacher:', error);
    res.status(500).json({ error: 'Failed to register teacher' });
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