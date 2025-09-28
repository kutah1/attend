import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';
import ConflictResolver from '../services/conflictResolver.js';

export const createSchool = async (req, res) => {
  try {
    // Check if req.body exists
    if (!req.body) {
      return res.status(400).json({ error: 'Request body is missing' });
    }
    
    const { name, plan_code } = req.body;
    
    // Validate input
    if (!name) {
      return res.status(400).json({ error: 'School name is required' });
    }
    
    const school = await School.create({ name, plan_code });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('school', school);
    }
    
    // Log the action
    await AuditLog.log({
      school_id: school.id,
      actor: 'system',
      action: 'CREATE_SCHOOL',
      details: JSON.stringify({ name: school.name })
    });
    
    res.status(201).json(school);
  } catch (error) {
    console.error('Error in createSchool:', error);
    res.status(500).json({ error: 'Failed to create school' });
  }
};

export const getSchools = async (req, res) => {
  try {
    const schools = await School.findAll();
    res.status(200).json(schools);
  } catch (error) {
    console.error('Error in getSchools:', error);
    res.status(500).json({ error: 'Failed to retrieve schools' });
  }
};

export const getSchoolById = async (req, res) => {
  try {
    const { id } = req.params;
    const school = await School.findById(id);
    
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    res.status(200).json(school);
  } catch (error) {
    console.error('Error in getSchoolById:', error);
    res.status(500).json({ error: 'Failed to retrieve school' });
  }
};

export const updateSchool = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, plan_code } = req.body;
    
    // Validate input
    if (!name) {
      return res.status(400).json({ error: 'School name is required' });
    }
    
    // Check if school exists
    const existingSchool = await School.findById(id);
    if (!existingSchool) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    const updatedSchool = await School.update(id, { name, plan_code });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('school', updatedSchool);
    }
    
    // Log the action
    await AuditLog.log({
      school_id: id,
      actor: 'system',
      action: 'UPDATE_SCHOOL',
      details: JSON.stringify({ 
        before: { name: existingSchool.name, plan_code: existingSchool.plan_code },
        after: { name, plan_code }
      })
    });
    
    res.status(200).json(updatedSchool);
  } catch (error) {
    console.error('Error in updateSchool:', error);
    res.status(500).json({ error: 'Failed to update school' });
  }
};

export const deleteSchool = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if school exists
    const existingSchool = await School.findById(id);
    if (!existingSchool) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    await School.delete(id);

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('school', { id, deleted: true });
    }
    
    // Log the action
    await AuditLog.log({
      school_id: id,
      actor: 'system',
      action: 'DELETE_SCHOOL',
      details: JSON.stringify({ name: existingSchool.name })
    });
    
    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteSchool:', error);
    res.status(500).json({ error: 'Failed to delete school' });
  }
};