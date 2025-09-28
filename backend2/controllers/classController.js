import Class from '../models/Class.js';
import UsageCounterService from '../services/usageCounterService.js';
import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';
import ConflictResolver from '../services/conflictResolver.js';

export const createClass = async (req, res) => {
  try {
    const { name, school_id, level } = req.body;
    const authenticated_school_id = req.user.school_id; // Get school_id from auth token

    // Validate input
    if (!name || !school_id) {
      return res.status(400).json({ error: 'Class name and school ID are required' });
    }

    // Ensure the class is being created for the authenticated user's school
    if (school_id !== authenticated_school_id) {
      return res.status(403).json({ error: 'Access denied. Cannot create class for another school.' });
    }
    
    // Verify that the school exists
    const school = await School.findById(school_id);
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }

    // Check if school has exceeded classes limit
    const hasExceededLimit = await UsageCounterService.hasExceededLimit(school_id, 'classes_created');
    if (hasExceededLimit) {
      return res.status(403).json({ 
        error: 'Maximum number of classes reached for your plan. Please upgrade to create more classes.' 
      });
    }
    
    const classRecord = await Class.create({ name, school_id, level });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('class', classRecord);
    }
    
    // Log the action
    await AuditLog.log({
      school_id,
      actor: 'system',
      action: 'CREATE_CLASS',
      details: JSON.stringify({ name: classRecord.name, class_id: classRecord.id })
    });

    // Track class creation in usage counter
    await UsageCounterService.incrementCounter(school_id, 'classes_created');
    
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
    const { name, level } = req.body;
    
    // Validate input
    if (!name) {
      return res.status(400).json({ error: 'Class name is required' });
    }
    
    // Check if class exists
    const existingClass = await Class.findById(id);
    if (!existingClass) {
      return res.status(404).json({ error: 'Class not found' });
    }
    
    const updatedClass = await Class.update(id, { name, level });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('class', updatedClass);
    }
    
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

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('class', { id, deleted: true });
    }
    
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