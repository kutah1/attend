import { getDbConnection } from '../config/db.js';

// Plan definitions and limits
const PLAN_LIMITS = {
  free: {
    name: 'Free',
    description: 'Perfect for small schools starting out',
    max_students: 50,
    max_teachers: 5,
    max_classes: 3,
    features: ['basic_attendance', 'basic_reports']
  },
  basic: {
    name: 'Basic',
    description: 'Great for growing schools',
    max_students: 200,
    max_teachers: 20,
    max_classes: 10,
    features: ['basic_attendance', 'basic_reports', 'csv_export']
  },
  pro: {
    name: 'Professional',
    description: 'Advanced features for larger schools',
    max_students: 1000,
    max_teachers: 100,
    max_classes: 50,
    features: ['basic_attendance', 'advanced_reports', 'csv_export', 'csv_import', 'analytics']
  },
  enterprise: {
    name: 'Enterprise',
    description: 'Unlimited resources and all features',
    max_students: -1, // Unlimited
    max_teachers: -1, // Unlimited
    max_classes: -1, // Unlimited
    features: ['basic_attendance', 'advanced_reports', 'csv_export', 'csv_import', 'analytics', 'api_access']
  }
};

class PlanService {
  static async getPlanInfo(schoolId) {
    const db = await getDbConnection();
    
    try {
      // Get school details
      const school = await db.get('SELECT * FROM schools WHERE id = ?', [schoolId]);
      
      if (!school) {
        throw new Error('School not found');
      }
      
      // Get current counts
      const [studentCount, teacherCount, classCount] = await Promise.all([
        db.get('SELECT COUNT(*) as count FROM students WHERE school_id = ?', [schoolId]),
        db.get('SELECT COUNT(*) as count FROM teachers WHERE school_id = ?', [schoolId]),
        db.get('SELECT COUNT(*) as count FROM classes WHERE school_id = ?', [schoolId])
      ]);
      
      // Get plan limits
      const planCode = school.plan_code || 'free';
      const planLimits = PLAN_LIMITS[planCode] || PLAN_LIMITS.free;
      
      return {
        school_id: schoolId,
        school_name: school.name,
        current_plan: planCode,
        limits: planLimits,
        usage: {
          students: studentCount.count,
          teachers: teacherCount.count,
          classes: classCount.count
        },
        status: this.checkPlanStatus(planLimits, studentCount.count, teacherCount.count, classCount.count)
      };
    } catch (error) {
      console.error('Error getting plan info:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async updatePlan(schoolId, newPlanCode) {
    const db = await getDbConnection();
    
    try {
      // Validate plan code
      if (!PLAN_LIMITS[newPlanCode]) {
        throw new Error('Invalid plan code');
      }
      
      // Check if school exists
      const school = await db.get('SELECT * FROM schools WHERE id = ?', [schoolId]);
      
      if (!school) {
        throw new Error('School not found');
      }
      
      // Update school plan
      await db.run(
        'UPDATE schools SET plan_code = ? WHERE id = ?',
        [newPlanCode, schoolId]
      );
      
      // Get updated school
      const updatedSchool = await db.get('SELECT * FROM schools WHERE id = ?', [schoolId]);
      
      // Get new plan info
      return await this.getPlanInfo(schoolId);
    } catch (error) {
      console.error('Error updating plan:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static checkPlanStatus(planLimits, studentCount, teacherCount, classCount) {
    // Check if any limit has been exceeded
    const studentExceeded = planLimits.max_students !== -1 && studentCount > planLimits.max_students;
    const teacherExceeded = planLimits.max_teachers !== -1 && teacherCount > planLimits.max_teachers;
    const classExceeded = planLimits.max_classes !== -1 && classCount > planLimits.max_classes;
    
    if (studentExceeded || teacherExceeded || classExceeded) {
      return {
        exceeded: true,
        warnings: [
          ...(studentExceeded ? [`Student limit exceeded: ${studentCount}/${planLimits.max_students}`] : []),
          ...(teacherExceeded ? [`Teacher limit exceeded: ${teacherCount}/${planLimits.max_teachers}`] : []),
          ...(classExceeded ? [`Class limit exceeded: ${classCount}/${planLimits.max_classes}`] : [])
        ]
      };
    }
    
    // Check if approaching limits (80% or more)
    const studentWarning = planLimits.max_students !== -1 && studentCount >= planLimits.max_students * 0.8;
    const teacherWarning = planLimits.max_teachers !== -1 && teacherCount >= planLimits.max_teachers * 0.8;
    const classWarning = planLimits.max_classes !== -1 && classCount >= planLimits.max_classes * 0.8;
    
    if (studentWarning || teacherWarning || classWarning) {
      return {
        exceeded: false,
        warnings: [
          ...(studentWarning ? [`Approaching student limit: ${studentCount}/${planLimits.max_students}`] : []),
          ...(teacherWarning ? [`Approaching teacher limit: ${teacherCount}/${planLimits.max_teachers}`] : []),
          ...(classWarning ? [`Approaching class limit: ${classCount}/${planLimits.max_classes}`] : [])
        ]
      };
    }
    
    return {
      exceeded: false,
      warnings: []
    };
  }
  
  static async validateAccess(schoolId, feature) {
    const db = await getDbConnection();
    
    try {
      // Get school details
      const school = await db.get('SELECT * FROM schools WHERE id = ?', [schoolId]);
      
      if (!school) {
        throw new Error('School not found');
      }
      
      // Get plan limits
      const planCode = school.plan_code || 'free';
      const planLimits = PLAN_LIMITS[planCode] || PLAN_LIMITS.free;
      
      // Check if feature is available in this plan
      const hasAccess = planLimits.features.includes(feature);
      
      return {
        hasAccess,
        planCode,
        requiredPlan: this.getRequiredPlanForFeature(feature)
      };
    } catch (error) {
      console.error('Error validating access:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static getRequiredPlanForFeature(feature) {
    for (const [plan, limits] of Object.entries(PLAN_LIMITS)) {
      if (limits.features.includes(feature)) {
        return plan;
      }
    }
    return 'enterprise'; // Default if not found
  }
  
  static getPlanDetails() {
    return PLAN_LIMITS;
  }
}

export default PlanService;