import PlanService from '../services/PlanService.js';
import AuditLog from '../models/AuditLog.js';

export const getPlanInfo = async (req, res) => {
  try {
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
      actor: 'admin', // In reality, this would be the admin user ID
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
    const plans = PlanService.getPlanDetails();
    res.status(200).json(plans);
  } catch (error) {
    console.error('Error in getAllPlans:', error);
    res.status(500).json({ error: 'Failed to retrieve plans' });
  }
};