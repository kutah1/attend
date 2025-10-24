import Class from '../models/Class.js';
import UsageCounterService from '../services/usageCounterService.js';
import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';
import ConflictResolver from '../services/conflictResolver.js';
import Student from '../models/Student.js'; // Import Student model
import ExportJob from '../models/ExportJob.js'; // Import ExportJob model
import { createObjectCsvWriter as createCsvWriter } from 'csv-writer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const createClass = async (req, res) => {
  try {
    const { name, school_id, grade, section, room, schedule } = req.body;
    const authenticated_school_id = req.user.school_id; // Get school_id from auth token

    // Validate input
    if (!name || !school_id) {
      return res.status(400).json({ error: 'Class name and school ID are required' });
    }

    // Authorization: Only headteachers or admins can create classes.
    if (!req.user || (req.user.role !== 'headteacher' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can create classes.' });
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

    // Check if a class with this name already exists in this school
    const existingClass = await Class.findByNameAndSchoolId(name, school_id);
    if (existingClass) {
      return res.status(409).json({ 
        error: 'A class with this name already exists in this school',
        field: 'name' 
      });
    }

    // Check if school has exceeded classes limit
    const hasExceededLimit = await UsageCounterService.hasExceededLimit(school_id, 'classes_created');
    if (hasExceededLimit) {
      return res.status(403).json({ 
        error: 'Maximum number of classes reached for your plan. Please upgrade to create more classes.' 
      });
    }
    
    const classRecord = await Class.create({ name, school_id, grade, section, room, schedule });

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
    const { name, grade, section, room, schedule, is_deleted } = req.body;
    
    // Authorization: Only headteachers or admins can update classes.
    if (!req.user || (req.user.role !== 'headteacher' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can update classes.' });
    }

    // Validate input
    if (!name) {
      return res.status(400).json({ error: 'Class name is required' });
    }

    // Check if class exists
    const existingClass = await Class.findById(id);
    if (!existingClass) {
      return res.status(404).json({ error: 'Class not found' });
    }

    // Check for unique name, excluding the current class
    if (name !== existingClass.name) { // Only check uniqueness if name is actually changing
      const classWithSameName = await Class.findByNameAndSchoolId(name, existingClass.school_id);
      if (classWithSameName && classWithSameName.id !== id) {
        return res.status(409).json({ error: 'A class with this name already exists in this school' });
      }
    }
    
    const updatedClass = await Class.update(id, { name, grade, section, room, schedule, is_deleted });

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
        before: { name: existingClass.name, grade: existingClass.grade, section: existingClass.section, room: existingClass.room, schedule: existingClass.schedule, is_deleted: existingClass.is_deleted },
        after: { name, grade, section, room, schedule, is_deleted }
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
    
    // Authorization: Only headteachers or admins can delete classes.
    if (!req.user || (req.user.role !== 'headteacher' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can delete classes.' });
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

export const exportStudentsByClass = async (req, res) => {
  try {
    const { id: class_id } = req.params; // Class ID
    const authenticated_school_id = req.user.school_id;

    // Check if class exists
    const existingClass = await Class.findById(class_id);
    if (!existingClass) {
      return res.status(404).json({ error: 'Class not found' });
    }

    if (existingClass.school_id !== authenticated_school_id) {
      return res.status(403).json({ error: 'Access denied. Cannot export students for another school.' });
    }

    const job = await ExportJob.create({
      school_id: authenticated_school_id,
      export_type: 'students_by_class',
      filters: { class_id },
      created_by: req.user.id // Assuming user ID is available in req.user
    });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('export_jobs', job);
    }

    // Log the action
    await AuditLog.log({
      school_id: authenticated_school_id,
      actor: req.user.id,
      action: 'INITIATE_STUDENT_EXPORT_BY_CLASS',
      details: JSON.stringify({ job_id: job.id, class_id })
    });

    res.status(202).json({ message: 'Student export initiated successfully', job_id: job.id });

  } catch (error) {
    console.error('Error in exportStudentsByClass:', error);
    res.status(500).json({ error: 'Failed to initiate student export' });
  }
};