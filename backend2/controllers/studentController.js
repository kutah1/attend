import Student from '../models/Student.js';
import Class from '../models/Class.js';
import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';

export const createStudent = async (req, res) => {
  try {
    const { class_id, school_id } = req.body;
    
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
    
    // In a real app, we would store PII locally only
    // For simplicity in this MVP, we'll just handle the non-PII data
    
    const student = await Student.create({
      class_id,
      school_id
    });
    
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