const { getRepository, LessThan, MoreThan, In } = require('typeorm');
const SupabaseService = require('./SupabaseService');
const debug = require('debug')('attendance:sync-service');

class SyncError extends Error {
    constructor(message, code, details = {}) {
        super(message);
        this.name = 'SyncError';
        this.code = code;
        this.details = details;
    }
}

/**
 * Sync service for pushing local data to the cloud.
 * Implements an outbox pattern with retries and exponential backoff.
 */
class SyncService {
  constructor(privacyEngine, config) {
    if (!privacyEngine || !config) {
        throw new SyncError('PrivacyEngine and config are required.', 'CONSTRUCTOR_FAILED');
    }
    this.privacyEngine = privacyEngine;
    this.config = config.sync;
    this.supabaseService = new SupabaseService();
    this.isRunning = false;
    this.retryTimeouts = new Map();
    this.accessToken = null;
    this.schoolId = null;
  }

  /**
   * Initializes the sync service with a user session and validates the environment.
   * @param {string} accessToken - The user's JWT access token.
   * @param {string} schoolId - The user's school ID.
   */
  async initialize(accessToken, schoolId) {
    if (!accessToken || !schoolId) {
      throw new SyncError('Access token and school ID are required for sync.', 'INIT_FAILED');
    }
    this.accessToken = accessToken;
    this.schoolId = schoolId;
    debug(`Initializing SyncService for school ${schoolId}`);

    try {
      const health = await this.privacyEngine.healthCheck();
      if (health.status !== 'healthy') {
        throw new SyncError(`Privacy engine is unhealthy: ${health.details}`, 'PRIVACY_ENGINE_UNHEALTHY');
      }

      await this.initializeSyncMetadata();
      this.cleanup(); // Clear any orphaned timeouts
      await this.resumePendingRetries();

      debug('✓ Sync service initialized successfully');
      return {
        status: 'initialized',
        pendingItems: await this.getPendingSyncCounts()
      };
    } catch (error) {
      debug('Sync service initialization failed:', error);
      throw new SyncError(`Initialization failed: ${error.message}`, 'INIT_FAILED', { originalError: error });
    }
  }

  /**
   * Resets processing status for items that were in progress during a crash.
   */
  async initializeSyncMetadata() {
    const outboxRepo = getRepository('Outbox');
    debug('Resetting status for orphaned outbox items.');
    await outboxRepo
      .createQueryBuilder()
      .update()
      .set({
        status: 'pending',
        last_error: 'Service restarted during processing.',
      })
      .where("status = 'processing'")
      .execute();
  }

  /**
   * Resumes retry operations for items that previously failed.
   */
  async resumePendingRetries() {
    const outboxRepo = getRepository('Outbox');
    const itemsToRetry = await outboxRepo.find({
      where: {
        status: 'failed',
        attempts: LessThan(this.config.maxRetryAttempts)
      },
    });

    if (itemsToRetry.length > 0) {
        debug(`Resuming ${itemsToRetry.length} pending retry operations.`);
        for (const item of itemsToRetry) {
            const backoffMs = this.calculateBackoff(item.attempts);
            this.scheduleRetry(item.id, backoffMs);
        }
    }
  }

  /**
   * Starts the main sync process for all pending items.
   */
  async syncAll(options = {}) {
    const { types = ['student', 'attendance'], batchSize = this.config.batchSize, force = false } = options;

    if (this.isRunning && !force) {
      debug('Sync already in progress. Skipping.');
      throw new SyncError('Sync already in progress. Use force=true to override.', 'SYNC_IN_PROGRESS');
    }

    this.isRunning = true;
    debug('🔄 Starting sync process...');
    const results = { students: { processed: 0, failed: 0 }, attendance: { processed: 0, failed: 0 } };

    try {
      for (const type of types) {
        debug(`📤 Syncing ${type} records...`);
        const typeResult = await this.syncType(type, batchSize);
        results[type === 'student' ? 'students' : type] = typeResult;
      }
      debug('✅ Sync process completed.');
      return results;
    } catch (error) {
      debug('❌ Sync process failed:', error);
      throw error; // Re-throw after logging
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Syncs a specific type of record in batches.
   */
  async syncType(type, batchSize) {
    const outboxRepo = getRepository('Outbox');
    let processed = 0, failed = 0, batches = 0;

    while (true) {
      const batch = await outboxRepo.find({
        where: { type, status: 'pending' },
        order: { created_at: 'ASC' },
        take: batchSize,
      });

      if (batch.length === 0) {
        break;
      }
      batches++;
      debug(`  Processing batch ${batches} of ${type}s with ${batch.length} items.`);

      try {
        await this.processBatch(type, batch);
        processed += batch.length;
      } catch (error) {
        debug(`  Batch ${batches} failed: ${error.message}`);
        failed += batch.length;
        // Error handling is done within processBatch, just count failures here.
      }
    }
    debug(`  Finished syncing ${type}: ${processed} processed, ${failed} failed.`);
    return { processed, failed, batches };
  }

  /**
   * Processes a single batch of outbox items within a transaction.
   */
  async processBatch(type, batch) {
    const batchIds = batch.map(item => item.id);
    const queryRunner = this.privacyEngine.db.createQueryRunner();
    await queryRunner.connect();
    
    try {
      // Mark batch as 'processing' to prevent re-picking
      await queryRunner.manager.getRepository('Outbox').update(batchIds, { status: 'processing' });

      const cloudRecords = batch.map(item => this.prepareRecordForCloud(type, item));
      
      await this.withRetry(async () => {
        if (type === 'student') {
          await this.supabaseService.upsertStudents(this.accessToken, cloudRecords);
        } else if (type === 'attendance') {
          await this.supabaseService.insertAttendanceRecords(this.accessToken, cloudRecords);
        }
      });

      // If successful, mark as 'synced'
      await queryRunner.manager.getRepository('Outbox').update(batchIds, {
        status: 'synced',
        synced_at: new Date(),
        last_error: null,
      });
      debug(`    Batch of ${batch.length} ${type}s synced successfully.`);
    } catch (error) {
      debug(`    Error processing batch: ${error.message}`);
      // If failed, mark as 'failed' and schedule retry
      await this.markBatchFailed(queryRunner.manager.getRepository('Outbox'), batch, error.message);
      throw new SyncError(`Batch sync failed for type ${type}`, 'BATCH_FAILED', { originalError: error });
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Prepares a record for cloud submission by parsing its payload and adding metadata.
   */
  prepareRecordForCloud(type, item) {
    try {
      const payload = JSON.parse(item.payload);
      
      const baseRecord = {
        school_id: this.schoolId,
        student_token: payload.student_token,
      };

      if (type === 'student') {
        return {
          ...baseRecord,
          class_token: payload.class_token || null,
          status: payload.status || 'active',
        };
      }
      if (type === 'attendance') {
        return {
          ...baseRecord,
          att_date: payload.att_date,
          period: payload.period || null,
          status: payload.status,
          reason_code: payload.reason_code || null,
        };
      }
      throw new Error(`Unknown sync type: ${type}`);
    } catch (error) {
      debug(`Error preparing record ${item.id}: ${error.message}`);
      throw new SyncError(`Invalid payload for item ${item.id}`, 'INVALID_PAYLOAD', { originalError: error });
    }
  }

  /**
   * Marks a batch of items as failed and schedules them for retry.
   */
  async markBatchFailed(outboxRepo, batch, errorMessage) {
    for (const item of batch) {
      const newAttempts = item.attempts + 1;
      await outboxRepo.update(item.id, {
        status: 'failed',
        attempts: newAttempts,
        last_error: errorMessage,
        last_attempt_at: new Date(),
      });

      if (newAttempts < this.config.maxRetryAttempts) {
        const backoffMs = this.calculateBackoff(newAttempts);
        this.scheduleRetry(item.id, backoffMs);
      } else {
        debug(`❌ Item ${item.id} exceeded max retry attempts. Marking as dead.`);
        await outboxRepo.update(item.id, { status: 'dead' });
      }
    }
  }

  /**
   * Schedules a single item to be retried after a delay.
   */
  scheduleRetry(itemId, delayMs) {
    if (this.retryTimeouts.has(itemId)) {
      clearTimeout(this.retryTimeouts.get(itemId));
    }
    debug(`⏰ Scheduled retry for item ${itemId} in ${delayMs}ms`);
    const timeoutId = setTimeout(() => {
      this.retryItem(itemId).catch(err => debug(`Retry for item ${itemId} failed: ${err.message}`));
      this.retryTimeouts.delete(itemId);
    }, delayMs);
    this.retryTimeouts.set(itemId, timeoutId);
  }

  /**
   * Retries a single failed item.
   */
  async retryItem(itemId) {
    const outboxRepo = getRepository('Outbox');
    const item = await outboxRepo.findOne(itemId);

    if (!item || item.status !== 'failed') {
      debug(`Skipping retry for item ${itemId}, status is now '${item?.status}'.`);
      return;
    }
    
    debug(`🔄 Retrying item ${itemId}...`);
    await this.processBatch(item.type, [item]);
  }

  /**
   * Executes an operation with exponential backoff retries.
   */
  async withRetry(operation) {
    let lastError;
    for (let attempt = 1; attempt <= this.config.maxRetryAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        if (attempt < this.config.maxRetryAttempts) {
          const delay = this.calculateBackoff(attempt);
          debug(`Retry attempt ${attempt} failed, waiting ${delay}ms: ${error.message}`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    throw lastError;
  }

  calculateBackoff(attempt) {
      return Math.min(
          this.config.maxBackoffMs,
          this.config.baseBackoffMs * Math.pow(this.config.backoffMultiplier, attempt - 1)
      );
  }

  /**
   * Gets counts of pending sync items by type.
   */
  async getPendingSyncCounts() {
    const outboxRepo = getRepository('Outbox');
    const counts = await outboxRepo
      .createQueryBuilder('outbox')
      .select('outbox.type', 'type')
      .addSelect('COUNT(*)', 'count')
      .where("outbox.status IN ('pending', 'failed')")
      .groupBy('outbox.type')
      .getRawMany();

    return counts.reduce((acc, row) => {
      acc[row.type] = parseInt(row.count, 10);
      return acc;
    }, {});
  }

  /**
   * Cleans up any running timers.
   */
  cleanup() {
    this.retryTimeouts.forEach(timeoutId => clearTimeout(timeoutId));
    this.retryTimeouts.clear();
    this.isRunning = false;
    debug('SyncService cleaned up.');
  }
}

module.exports = SyncService;