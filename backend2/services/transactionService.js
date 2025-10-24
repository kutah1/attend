import { getDbConnection } from '../config/db.js';

/**
 * TransactionService — Utility for managing SQLite transactions safely
 * and with retry logic for busy/locked database states.
 */
class TransactionService {
  // Run a function inside a transaction (commit/rollback automatically)
  static async withTransaction(callback) {
    const db = await getDbConnection();
    let result;

    try {
      await db.run('BEGIN TRANSACTION');
      result = await callback(db);
      await db.run('COMMIT');
      return result;
    } catch (error) {
      await db.run('ROLLBACK');
      console.error('Transaction failed:', error);
      throw error;
    }
    // ❌ Do NOT close the DB here — shared connection
  }

  // Run a transaction with fallback handler if it fails
  static async withSafeTransaction(callback, fallback) {
    const db = await getDbConnection();

    try {
      await db.run('BEGIN TRANSACTION');
      const result = await callback(db);
      await db.run('COMMIT');
      return result;
    } catch (error) {
      console.error('Transaction failed:', error);
      await db.run('ROLLBACK');

      if (fallback) {
        try {
          return await fallback(error);
        } catch (fallbackError) {
          console.error('Fallback failed:', fallbackError);
          throw fallbackError;
        }
      }

      throw error;
    }
  }

  // Retry a transaction automatically on failure
  static async withRetry(callback, maxRetries = 3, delayMs = 1000) {
    let lastError;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.withTransaction(callback);
      } catch (error) {
        lastError = error;
        console.error(`Transaction attempt ${attempt} failed:`, error);

        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, delayMs * attempt));
        }
      }
    }

    throw lastError;
  }

  // Simulate table lock (SQLite uses entire database-level locking)
  static async lockTable(db) {
    await db.run('BEGIN EXCLUSIVE TRANSACTION');
    return {
      release: async () => {
        await db.run('COMMIT');
      }
    };
  }

  // Optimistic locking pattern (version checking)
  static async withOptimisticLock(callback, checkVersionFn, updateVersionFn, maxRetries = 3) {
    let attempt = 0;

    while (attempt < maxRetries) {
      try {
        const version = await checkVersionFn();
        return await this.withTransaction(async (db) => {
          const newVersion = await callback(db, version);
          await updateVersionFn(newVersion);
          return newVersion;
        });
      } catch (error) {
        attempt++;
        if (attempt >= maxRetries) {
          throw new Error('Optimistic lock retry limit exceeded');
        }
        console.warn(`Optimistic lock retry ${attempt}/${maxRetries}...`);
        await new Promise(resolve => setTimeout(resolve, 100 * Math.pow(2, attempt)));
      }
    }
  }

  // Retry on "database is locked" or "busy" errors
  static async withDeadlockRetry(callback, maxRetries = 3, delayMs = 1000) {
    let attempt = 0;
    let lastError;

    while (attempt < maxRetries) {
      try {
        return await this.withTransaction(callback);
      } catch (error) {
        if (
          !error.message.includes('database is locked') &&
          !error.message.includes('busy')
        ) {
          throw error;
        }

        lastError = error;
        attempt++;
        console.warn(`Database locked — retry ${attempt}/${maxRetries}`);

        if (attempt < maxRetries) {
          await new Promise(resolve =>
            setTimeout(resolve, delayMs * Math.pow(2, attempt - 1))
          );
        }
      }
    }

    throw lastError || new Error('Transaction failed after retries');
  }
}

export default TransactionService;
