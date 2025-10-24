import PlanService from '../services/PlanService.js';
import AuditLog from '../models/AuditLog.js';
import ImportStagingLocal from '../models/ImportStagingLocal.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import Class from '../models/Class.js';
import ConflictResolver from '../services/conflictResolver.js';

export const getPlanInfo = async (req, res) => {
  try {
    // Authorization: Only admins or headteachers can access plan information.
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'headteacher')) {
      return res.status(403).json({ error: 'Unauthorized: Only admins or headteachers can access plan information.' });
    }

    const { school_id } = req.params;
    
    const planInfo = await PlanService.getPlanInfo(school_id);
    
    res.status(200).json(planInfo);
  } catch (error) {
    console.error('Error in getPlanInfo:', error);
    res.status(error.message === 'School not found' ? 404 : 500).json({ error: error.message });
  }
};

export const updatePlan = async (req, res) => {
  try {
    // Authorization: Only admins or headteachers can update plans.
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'headteacher')) {
      return res.status(403).json({ error: 'Unauthorized: Only admins or headteachers can update plans.' });
    }

    const { school_id } = req.params;
    const { plan_code } = req.body;
    
    if (!plan_code) {
      return res.status(400).json({ error: 'Plan code is required' });
    }
    
    // Get current plan before update for audit log
    const currentPlan = await PlanService.getPlanInfo(school_id);
    
    const updatedPlan = await PlanService.updatePlan(school_id, plan_code);
    
    // Log the action
    await AuditLog.log({
      school_id,
      actor: req.user.id, // In reality, this would be the admin user ID
      action: 'UPDATE_PLAN',
      details: JSON.stringify({ 
        old_plan: currentPlan.current_plan,
        new_plan: plan_code
      })
    });
    
    res.status(200).json(updatedPlan);
  } catch (error) {
    console.error('Error in updatePlan:', error);
    
    if (error.message === 'School not found') {
      res.status(404).json({ error: 'School not found' });
    } else if (error.message === 'Invalid plan code') {
      res.status(400).json({ error: 'Invalid plan code' });
    } else {
      res.status(500).json({ error: 'Failed to update plan' });
    }
  }
};

export const getAllPlans = async (req, res) => {
  try {
    // Authorization: Only admins or headteachers can access all plans.
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'headteacher')) {
      return res.status(403).json({ error: 'Unauthorized: Only admins or headteachers can access all plans.' });
    }

    const planLimits = PlanService.getPlanDetails();
    // Format plans into a more user-friendly structure with enhanced information
    const plans = Object.entries(planLimits).map(([plan_code, details]) => ({
      plan_code,
      name: details.name,
      description: details.description,
      limits: {
        max_students: details.max_students,
        max_teachers: details.max_teachers,
        max_classes: details.max_classes,
        features: details.features
      },
      recommended: plan_code === 'pro', // Highlight the pro plan
      popular: plan_code === 'basic' // Mark basic plan as popular
    }));
    res.status(200).json(plans);
  } catch (error) {
    console.error('Error in getAllPlans:', error);
    res.status(500).json({ error: 'Failed to retrieve plans' });
  }
};

export const getImportStagingRecords = async (req, res) => {
  try {
    // Authorization: Only admins or headteachers can access import staging records.
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'headteacher')) {
      return res.status(403).json({ error: 'Unauthorized: Only admins or headteachers can access import staging records.' });
    }

    const { school_id, status, data_type } = req.query;
    const filters = {};
    if (school_id) filters.school_id = school_id;
    if (status) filters.status = status;
    if (data_type) filters.data_type = data_type;

    const records = await ImportStagingLocal.findAll(filters);
    res.status(200).json(records);
  } catch (error) {
    console.error('Error in getImportStagingRecords:', error);
    res.status(500).json({ error: 'Failed to retrieve import staging records' });
  }
};

export const getImportStagingRecordById = async (req, res) => {
  try {
    // Authorization: Only admins or headteachers can access import staging records.
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'headteacher')) {
      return res.status(403).json({ error: 'Unauthorized: Only admins or headteachers can access import staging records.' });
    }

    const { id } = req.params;
    const record = await ImportStagingLocal.findById(id);

    if (!record) {
      return res.status(404).json({ error: 'Import staging record not found' });
    }

    res.status(200).json(record);
  } catch (error) {
    console.error('Error in getImportStagingRecordById:', error);
    res.status(500).json({ error: 'Failed to retrieve import staging record' });
  }
};

export const approveImportStagingRecord = async (req, res) => {
  try {
    // Authorization: Only admins or headteachers can approve import staging records.
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'headteacher')) {
      return res.status(403).json({ error: 'Unauthorized: Only admins or headteachers can approve import staging records.' });
    }

    const { id } = req.params;
    const record = await ImportStagingLocal.findById(id);

    if (!record) {
      return res.status(404).json({ error: 'Import staging record not found' });
    }

    if (record.status !== 'pending_sync') {
      return res.status(400).json({ error: 'Record is not in pending_sync status' });
    }

    const { school_id, data_type, raw_data_json } = record;
    let successCount = 0;
    let errorCount = 0;
    const errors = [];

    for (const data of raw_data_json) {
      try {
        switch (data_type) {
          case 'student':
            // Create or update student record
            const student = await Student.create({
              ...data,
              school_id: school_id, // Explicitly use school_id from the staging record
              status: 'enrolled' // Approved students are enrolled
            });
            if (req.isSupabaseAvailable) {
              await ConflictResolver.syncToCloud('student', student);
            }
            break;
          case 'teacher':
            // Create or update teacher record
            const teacher = await Teacher.create({
              ...data,
              school_id: school_id, // Explicitly use school_id from the staging record
              approved: 1 // Approved teachers
            });
            if (req.isSupabaseAvailable) {
              await ConflictResolver.syncToCloud('teacher', teacher);
            }
            break;
          case 'class':
            // Create or update class record
            const classRecord = await Class.create({
              ...data,
              school_id: school_id, // Explicitly use school_id from the staging record
            });
            if (req.isSupabaseAvailable) {
              await ConflictResolver.syncToCloud('class', classRecord);
            }
            break;
          default:
            throw new Error(`Unknown data type: ${data_type}`);
        }
        successCount++;
      } catch (itemError) {
        errorCount++;
        errors.push({ data, error: itemError.message });
        console.error(`Error processing item for ${data_type} import:`, itemError);
      }
    }

    const newStatus = errorCount === 0 ? 'completed' : 'error';
    const errorDetails = errors.length > 0 ? JSON.stringify(errors) : null;

    await ImportStagingLocal.update(id, { status: newStatus, error_details: errorDetails });

    // Log the action
    await AuditLog.log({
      school_id,
      actor: req.user.id,
      action: 'APPROVE_IMPORT',
      details: JSON.stringify({ 
        staging_id: id, 
        data_type, 
        success_count: successCount, 
        error_count: errorCount, 
        new_status: newStatus 
      })
    });

    if (errorCount > 0) {
      return res.status(207).json({ 
        message: 'Import processed with some errors', 
        success_count: successCount, 
        error_count: errorCount, 
        errors 
      });
    }

    res.status(200).json({ message: 'Import approved and processed successfully' });

  } catch (error) {
    console.error('Error in approveImportStagingRecord:', error);
    res.status(500).json({ error: 'Failed to approve import staging record' });
  }
};

export const rejectImportStagingRecord = async (req, res) => {
  try {
    // Authorization: Only admins or headteachers can reject import staging records.
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'headteacher')) {
      return res.status(403).json({ error: 'Unauthorized: Only admins or headteachers can reject import staging records.' });
    }

    const { id } = req.params;
    const record = await ImportStagingLocal.findById(id);

    if (!record) {
      return res.status(404).json({ error: 'Import staging record not found' });
    }

    if (record.status !== 'pending_sync') {
      return res.status(400).json({ error: 'Record is not in pending_sync status' });
    }

    await ImportStagingLocal.update(id, { status: 'rejected', error_details: 'Rejected by Headteacher' });

    // Log the action
    await AuditLog.log({
      school_id: record.school_id,
      actor: req.user.id,
      action: 'REJECT_IMPORT',
      details: JSON.stringify({ staging_id: id, data_type: record.data_type })
    });

    res.status(200).json({ message: 'Import staging record rejected successfully' });

  } catch (error) {
    console.error('Error in rejectImportStagingRecord:', error);
    res.status(500).json({ error: 'Failed to reject import staging record' });
  }
};