import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';

class TrackingService {
  static async trackChange(tableName, recordId, operation, details = null) {
    const db = await getDbConnection();
    try {
      await db.run(
        `INSERT INTO sync_queue 
         (id, table_name, record_id, operation, details, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          uuidv4(),
          tableName,
          recordId,
          operation,
          JSON.stringify(details),
          new Date().toISOString()
        ]
      );
    } catch (error) {
      console.error('Error tracking change:', error);
      throw error;
    }
    // ❌ Do NOT close the db — it’s a shared connection
  }
}

export default TrackingService;
