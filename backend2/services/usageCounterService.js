import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import PlanService from './PlanService.js';
import supabaseService from './supabaseService.js';
import ImprovedSyncService from './improvedSyncService.js';

class UsageCounterService {
  /**
   * Increments a specific counter for a given school and month/year.
   * If the counter record doesn't exist, it creates one.
   * @param {string} schoolId - The ID of the school.
   * @param {string} counterName - The name of the counter to increment (e.g., 'attendance_records_marked').
   * @param {number} incrementBy - The amount to increment the counter by.
   */
  static async incrementCounter(schoolId, counterName, incrementBy = 1) {
    const db = await getDbConnection();
    const monthYear = new Date().toISOString().slice(0, 7); // YYYY-MM

    try {
      await db.run('BEGIN TRANSACTION');

      let counter = await db.get(
        `SELECT * FROM usage_counters WHERE school_id = ? AND month_year = ?`,
        [schoolId, monthYear]
      );

      if (!counter) {
        // Create new counter record if it doesn't exist
        counter = {
          id: uuidv4(),
          school_id: schoolId,
          month_year: monthYear,
          csv_exports: 0,
          classes_created: 0,
          teachers_created: 0,
          attendance_records_marked: 0, // Initialize new counter
          created_at: new Date().toISOString()
        };
        counter[counterName] = incrementBy; // Set initial value for the specific counter

        await db.run(
          `INSERT INTO usage_counters (id, school_id, month_year, csv_exports, classes_created, teachers_created, attendance_records_marked, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            counter.id,
            counter.school_id,
            counter.month_year,
            counter.csv_exports,
            counter.classes_created,
            counter.teachers_created,
            counter.attendance_records_marked,
            counter.created_at
          ]
        );
        await ImprovedSyncService.trackChange(db, 'usage_counters', counter.id, 'insert', counter);
      } else {
        // Increment existing counter
        const currentCount = counter[counterName] || 0;
        await db.run(
          `UPDATE usage_counters SET ${counterName} = ? WHERE id = ?`,
          [currentCount + incrementBy, counter.id]
        );
        const updatedCounter = await db.get('SELECT * FROM usage_counters WHERE id = ?', [counter.id]);
        if (updatedCounter) {
          await ImprovedSyncService.trackChange(db, 'usage_counters', counter.id, 'update', updatedCounter);
        }
      }

      await db.run('COMMIT');
      console.log(`Usage counter '${counterName}' for school ${schoolId} incremented by ${incrementBy}.`);
    } catch (error) {
      await db.run('ROLLBACK');
      console.error(`Error incrementing usage counter '${counterName}' for school ${schoolId}:`, error);
      throw error;
    } finally {
      await db.close();
    }
  }

  /**
   * Checks if a school has exceeded their plan limits for a specific counter
   * @param {string} schoolId - The ID of the school
   * @param {string} counterName - The name of the counter to check
   * @returns {Promise<boolean>} - True if limit is exceeded, false otherwise
   */
  static async hasExceededLimit(schoolId, counterName) {
    const db = await getDbConnection();
    const monthYear = new Date().toISOString().slice(0, 7);

    try {
      // Get current usage
      const counter = await db.get(
        `SELECT ${counterName} FROM usage_counters WHERE school_id = ? AND month_year = ?`,
        [schoolId, monthYear]
      );
      
      // Get school's plan details
      const schoolPlan = await db.get(
        'SELECT plan_code FROM schools WHERE id = ?',
        [schoolId]
      );

      if (!schoolPlan) {
        throw new Error(`School ${schoolId} not found`);
      }

      const planDetails = PlanService.getPlanDetails()[schoolPlan.plan_code];
      if (!planDetails) {
        throw new Error(`Invalid plan code for school ${schoolId}`);
      }

      // Get limit for this counter from plan details
      const limit = planDetails.limits?.[counterName];
      if (!limit) return false; // No limit defined for this counter

      const currentUsage = counter?.[counterName] || 0;
      return currentUsage >= limit;
    } finally {
      await db.close();
    }
  }

  /**
   * Syncs usage counters with Supabase
   * @param {string} schoolId - The ID of the school
   */
  static async syncWithSupabase(schoolId) {
    const db = await getDbConnection();
    try {
      const counters = await db.all(
        'SELECT * FROM usage_counters WHERE school_id = ?',
        [schoolId]
      );

      for (const counter of counters) {
        await supabaseService.upsertUsageCounter({
          id: counter.id,
          school_id: counter.school_id,
          month_year: counter.month_year,
          csv_exports: counter.csv_exports,
          classes_created: counter.classes_created,
          teachers_created: counter.teachers_created,
          attendance_records_marked: counter.attendance_records_marked,
          created_at: counter.created_at
        });
      }

      console.log(`Usage counters synced with Supabase for school ${schoolId}`);
    } catch (error) {
      console.error(`Error syncing usage counters with Supabase for school ${schoolId}:`, error);
      throw error;
    } finally {
      await db.close();
    }
  }

  /**
   * Gets the current usage counts for a school
   * @param {string} schoolId - The ID of the school
   * @returns {Promise<Object>} - The usage counts
   */
  static async getUsageCounts(schoolId) {
    const db = await getDbConnection();
    const monthYear = new Date().toISOString().slice(0, 7);

    try {
      const counter = await db.get(
        `SELECT * FROM usage_counters WHERE school_id = ? AND month_year = ?`,
        [schoolId, monthYear]
      );

      return counter || {
        csv_exports: 0,
        classes_created: 0,
        teachers_created: 0,
        attendance_records_marked: 0
      };
    } finally {
      await db.close();
    }
  }
}

export default UsageCounterService;