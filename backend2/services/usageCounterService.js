import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';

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
      } else {
        // Increment existing counter
        const currentCount = counter[counterName] || 0;
        await db.run(
          `UPDATE usage_counters SET ${counterName} = ? WHERE id = ?`,
          [currentCount + incrementBy, counter.id]
        );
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
}

export default UsageCounterService;