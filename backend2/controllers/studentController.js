import Student from '../models/Student.js';
import Class from '../models/Class.js';
import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';
import ConflictResolver from '../services/conflictResolver.js';

export const createStudent = async (req, res) => {
  try {
    const { class_id, school_id, first_name, last_name, dob, gender, parent_phone, active } = req.body;
    
    // Validate input
    if (!class_id || !school_id) {
      return res.status(400).json({ error: 'Class ID and school ID are required' });
    }
    
    // Verify that the school exists
    const school = await School.findById(school_id);
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    // Verify that the class exists
    const classRecord = await Class.findById(class_id);
    if (!classRecord) {
      return res.status(404).json({ error: 'Class not found' });
    }
    
    // Store both PII and non-PII data in local SQLite database
    // PII fields (first_name, last_name) will be excluded during Supabase sync
    
    const student = await Student.create({
      class_id,
      school_id,
      first_name,
      last_name,
      dob,
      gender,
      parent_phone,
      active
    });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('student', student);
    }
    
    // Log the action
    await AuditLog.log({
      school_id,
      actor: 'system',
      action: 'CREATE_STUDENT',
      details: JSON.stringify({ 
        student_code: student.student_code,
        class_id 
      })
    });
    
    res.status(201).json(student);
  } catch (error) {
    console.error('Error in createStudent:', error);
    res.status(500).json({ error: 'Failed to create student' });
  }
};

export const getStudents = async (req, res) => {
  try {
    const { school_id, class_id } = req.query;
    const filters = {};
    
    if (school_id) filters.school_id = school_id;
    if (class_id) filters.class_id = class_id;
    
    const students = await Student.findAll(filters);
    res.status(200).json(students);
  } catch (error) {
    console.error('Error in getStudents:', error);
    res.status(500).json({ error: 'Failed to retrieve students' });
  }
};

export const getStudentById = async (req, res) => {
  try {
    const { id } = req.params;
    const student = await Student.findById(id);
    
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    res.status(200).json(student);
  } catch (error) {
    console.error('Error in getStudentById:', error);
    res.status(500).json({ error: 'Failed to retrieve student' });
  }
};

export const updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const { class_id, first_name, last_name, dob, gender, parent_phone, active } = req.body;
    
    // Validate input
    if (!class_id) {
      return res.status(400).json({ error: 'Class ID is required' });
    }
    
    // Check if student exists
    const existingStudent = await Student.findById(id);
    if (!existingStudent) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    const updatedStudent = await Student.update(id, { class_id, first_name, last_name, dob, gender, parent_phone, active });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('student', updatedStudent);
    }
    
    // Log the action
    await AuditLog.log({
      school_id: existingStudent.school_id,
      actor: 'system',
      action: 'UPDATE_STUDENT',
      details: JSON.stringify({ 
        before: { first_name: existingStudent.first_name, last_name: existingStudent.last_name },
        after: { first_name, last_name }
      })
    });
    
    res.status(200).json(updatedStudent);
  } catch (error) {
    console.error('Error in updateStudent:', error);
    res.status(500).json({ error: 'Failed to update student' });
  }
};

export const deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if student exists
    const existingStudent = await Student.findById(id);
    if (!existingStudent) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    await Student.delete(id);

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('student', { id, deleted: true });
    }
    
    // Log the action
    await AuditLog.log({
      school_id: existingStudent.school_id,
      actor: 'system',
      action: 'DELETE_STUDENT',
      details: JSON.stringify({ student_code: existingStudent.student_code })
    });
    
    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteStudent:', error);
    res.status(500).json({ error: 'Failed to delete student' });
  }
};