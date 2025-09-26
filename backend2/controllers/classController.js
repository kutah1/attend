import Class from '../models/Class.js';
import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';

export const createClass = async (req, res) => {
  try {
    const { name, school_id, grade, section, room, schedule } = req.body;
    
    // Validate input
    if (!name || !school_id) {
      return res.status(400).json({ error: 'Class name and school ID are required' });
    }
    
    // Verify that the school exists
    const school = await School.findById(school_id);
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    const classRecord = await Class.create({ name, school_id, grade, section, room, schedule });
    
    // Log the action
    await AuditLog.log({
      school_id,
      actor: 'system',
      action: 'CREATE_CLASS',
      details: JSON.stringify({ name: classRecord.name, class_id: classRecord.id })
    });
    
    res.status(201).json(classRecord);
  } catch (error) {
    console.error('Error in createClass:', error);
    res.status(500).json({ error: 'Failed to create class' });
  }
};

export const getClasses = async (req, res) => {
  try {
    const { school_id } = req.query;
    const classes = await Class.findAll(school_id);
    res.status(200).json(classes);
  } catch (error) {
    console.error('Error in getClasses:', error);
    res.status(500).json({ error: 'Failed to retrieve classes' });
  }
};

export const getClassById = async (req, res) => {
  try {
    const { id } = req.params;
    const classRecord = await Class.findById(id);
    
    if (!classRecord) {
      return res.status(404).json({ error: 'Class not found' });
    }
    
    res.status(200).json(classRecord);
  } catch (error) {
    console.error('Error in getClassById:', error);
    res.status(500).json({ error: 'Failed to retrieve class' });
  }
};

export const updateClass = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, grade, section, room, schedule } = req.body;
    
    // Validate input
    if (!name) {
      return res.status(400).json({ error: 'Class name is required' });
    }
    
    // Check if class exists
    const existingClass = await Class.findById(id);
    if (!existingClass) {
      return res.status(404).json({ error: 'Class not found' });
    }
    
    const updatedClass = await Class.update(id, { name, grade, section, room, schedule });
    
    // Log the action
    await AuditLog.log({
      school_id: existingClass.school_id,
      actor: 'system',
      action: 'UPDATE_CLASS',
      details: JSON.stringify({ 
        before: { name: existingClass.name },
        after: { name }
      })
    });
    
    res.status(200).json(updatedClass);
  } catch (error) {
    console.error('Error in updateClass:', error);
    res.status(500).json({ error: 'Failed to update class' });
  }
};

export const deleteClass = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if class exists
    const existingClass = await Class.findById(id);
    if (!existingClass) {
      return res.status(404).json({ error: 'Class not found' });
    }
    
    await Class.delete(id);
    
    // Log the action
    await AuditLog.log({
      school_id: existingClass.school_id,
      actor: 'system',
      action: 'DELETE_CLASS',
      details: JSON.stringify({ name: existingClass.name })
    });
    
    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteClass:', error);
    res.status(500).json({ error: 'Failed to delete class' });
  }
};