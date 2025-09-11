const SupabaseService = require('./SupabaseService');

/**
 * Sync service for pushing local data to cloud
 * Implements outbox pattern with retries and exponential backoff
 */
class SyncService {
  constructor(localDb, config) {
    this.localDb = localDb;
    this.config = config;
    this.supabaseService = new SupabaseService();
    this.isRunning = false;
    this.retryTimeouts = new Map();
  }

  /**
   * Initialize sync service with user session
   */
  async initialize(accessToken) {
    if (!accessToken) {
      throw new Error('Access token required for sync operations');
    }

    this.supabaseService.setUserSession(accessToken);
    
    // Verify connection and permissions
    const connectionTest = await this.supabaseService.testConnection(accessToken);
    if (connectionTest.user.status !== 'connected') {
      throw new Error(`User connection failed: ${connectionTest.user.error || 'Unknown error'}`);
    }

    console.log('✓ Sync service initialized with user session');
  }

  /**
   * Start sync process for all pending items
   */
  async syncAll(options = {}) {
    const { 
      types = ['student', 'attendance', 'class'],
      batchSize = this.config.sync.batchSize,
      force = false 
    } = options;

    if (this.isRunning && !force) {
      throw new Error('Sync already in progress. Use force=true to override.');
    }

    this.isRunning = true;
    
    try {
      console.log('🔄 Starting sync process...');
      
      const results = {
        students: { processed: 0, errors: 0 },
        attendance: { processed: 0, errors: 0 },
        classes: { processed: 0, errors: 0 },
        startTime: new Date(),
        endTime: null
      };

      // Sync each type in order
      for (const type of types) {
        console.log(`📤 Syncing ${type} records...`);
        const typeResult = await this.syncType(type, batchSize);
        results[type === 'class' ? 'classes' : type] = typeResult;
      }

      results.endTime = new Date();
      results.duration = results.endTime - results.startTime;

      console.log(`✅ Sync completed in ${results.duration}ms`);
      
      // Update sync metadata
      await this.updateSyncMetadata('last_sync_completed', results.endTime.toISOString());
      await this.updateSyncMetadata('last_sync_results', JSON.stringify(results));

      return results;

    } catch (error) {
      console.error('❌ Sync failed:', error.message);
      await this.updateSyncMetadata('last_sync_error', error.message);
      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Sync specific type of records
   */
  async syncType(type, batchSize) {
    const pendingItems = await this.getPendingItems(type);
    
    if (pendingItems.length === 0) {
      console.log(`  No pending ${type} records`);
      return { processed: 0, errors: 0, batches: 0 };
    }

    console.log(`  Found ${pendingItems.length} pending ${type} records`);

    let processed = 0;
    let errors = 0;
    let batches = 0;

    // Process in batches
    for (let i = 0; i < pendingItems.length; i += batchSize) {
      const batch = pendingItems.slice(i, i + batchSize);
      batches++;

      try {
        await this.processBatch(type, batch);
        processed += batch.length;
        console.log(`    Batch ${batches}: ${batch.length} records processed`);
      } catch (error) {
        console.error(`    Batch ${batches} failed:`, error.message);
        errors += batch.length;
        
        // Mark batch items as failed
        await this.markBatchFailed(batch, error.message);
      }
    }

    return { processed, errors, batches };
  }

  /**
   * Get pending items from outbox
   */
  async getPendingItems(type) {
    const items = await this.localDb.all(`
      SELECT * FROM outbox 
      WHERE type = ? AND synced_at IS NULL
      ORDER BY created_at ASC
    `, [type]);

    return items;
  }

  /**
   * Process a batch of outbox items
   */
  async processBatch(type, batch) {
    // Prepare cloud data
    const cloudRecords = batch.map(item => {
      const payload = JSON.parse(item.payload);
      
      if (type === 'student') {
        return this.prepareStudentForCloud(payload);
      } else if (type === 'attendance') {
        return this.prepareAttendanceForCloud(payload);
      } else if (type === 'class') {
        return this.prepareClassForCloud(payload);
      }
      
      throw new Error(`Unknown sync type: ${type}`);
    });

    // Send to cloud
    let cloudResult;
    if (type === 'student') {
      cloudResult = await this.supabaseService.upsertStudents(cloudRecords);
    } else if (type === 'attendance') {
      cloudResult = await this.supabaseService.insertAttendanceRecords(cloudRecords);
    } else if (type === 'class') {
      // Classes are embedded in student records, skip for now
      cloudResult = [];
    }

    // Mark as synced
    await this.markBatchSynced(batch);

    return cloudResult;
  }

  /**
   * Prepare student record for cloud (anonymized)
   */
  prepareStudentForCloud(payload) {
    // Ensure all required fields are present
    if (!payload.student_token) {
      throw new Error('Missing student_token in student payload');
    }

    return {
      school_id: this.getSchoolIdFromSession(),
      student_token: payload.student_token,
      class_token: payload.class_token || null, // Ensure class_token is not undefined
      status: payload.status || 'active', // Default to active if status is missing
      // The following fields are often not in the outbox for a simple status change
      effective_from: payload.effective_from || null,
      effective_to: payload.effective_to || null,
      attributes_hash: payload.attributes_hash || null
    };
  }

  /**
   * Prepare attendance record for cloud (anonymized)
   */
  prepareAttendanceForCloud(payload) {
    return {
      school_id: this.getSchoolIdFromSession(),
      student_token: payload.student_token,
      att_date: payload.att_date,
      period: payload.period || null,
      status: payload.status,
      reason_code: payload.reason_code || null
    };
  }

  /**
   * Prepare class record for cloud (anonymized)
   */
  prepareClassForCloud(payload) {
    return {
      class_token: payload.class_token,
      class_name: payload.class_name // This might be anonymized in future
    };
  }

  /**
   * Mark batch as successfully synced
   */
  async markBatchSynced(batch) {
    const ids = batch.map(item => item.id);
    const placeholders = ids.map(() => '?').join(',');
    
    await this.localDb.run(`
      UPDATE outbox 
      SET synced_at = CURRENT_TIMESTAMP,
          attempts = attempts + 1,
          last_attempt_at = CURRENT_TIMESTAMP
      WHERE id IN (${placeholders})
    `, ids);
  }

  /**
   * Mark batch as failed with error
   */
  async markBatchFailed(batch, errorMessage) {
    for (const item of batch) {
      const newAttempts = item.attempts + 1;
      
      // Calculate backoff delay
      const backoffMs = Math.min(
        this.config.sync.maxBackoffMs,
        1000 * Math.pow(this.config.sync.backoffMultiplier, newAttempts - 1)
      );

      await this.localDb.run(`
        UPDATE outbox 
        SET attempts = ?,
            last_error = ?,
            last_attempt_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [newAttempts, errorMessage, item.id]);

      // Schedule retry if under max attempts
      if (newAttempts < this.config.sync.maxRetryAttempts) {
        this.scheduleRetry(item.id, backoffMs);
      } else {
        console.error(`❌ Item ${item.id} exceeded max retry attempts, giving up`);
      }
    }
  }

  /**
   * Schedule retry for failed item
   */
  scheduleRetry(itemId, delayMs) {
    // Clear existing timeout
    if (this.retryTimeouts.has(itemId)) {
      clearTimeout(this.retryTimeouts.get(itemId));
    }

    // Schedule new retry
    const timeoutId = setTimeout(async () => {
      try {
        console.log(`🔄 Retrying item ${itemId}...`);
        await this.retryItem(itemId);
      } catch (error) {
        console.error(`Retry failed for item ${itemId}:`, error.message);
      } finally {
        this.retryTimeouts.delete(itemId);
      }
    }, delayMs);

    this.retryTimeouts.set(itemId, timeoutId);
    console.log(`⏰ Scheduled retry for item ${itemId} in ${delayMs}ms`);
  }

  /**
   * Retry individual item
   */
  async retryItem(itemId) {
    const item = await this.localDb.get('SELECT * FROM outbox WHERE id = ?', [itemId]);
    
    if (!item || item.synced_at) {
      return; // Already synced or not found
    }

    await this.processBatch(item.type, [item]);
  }

  /**
   * Get school ID from current session (mock implementation)
   */
  getSchoolIdFromSession() {
    // In real implementation, extract from JWT
    // For now, return a placeholder
    return '00000000-0000-0000-0000-000000000000';
  }

  /**
   * Update sync metadata
   */
  async updateSyncMetadata(key, value) {
    await this.localDb.run(`
      INSERT OR REPLACE INTO sync_metadata (key, value)
      VALUES (?, ?)
    `, [key, value]);
  }

  /**
   * Get sync status
   */
  async getSyncStatus() {
    const pendingCounts = await this.localDb.all(`
      SELECT type, COUNT(*) as count
      FROM outbox 
      WHERE synced_at IS NULL
      GROUP BY type
    `);

    const lastSync = await this.localDb.get(
      'SELECT value FROM sync_metadata WHERE key = ?',
      ['last_sync_completed']
    );

    const lastError = await this.localDb.get(
      'SELECT value FROM sync_metadata WHERE key = ?',
      ['last_sync_error']
    );

    const pending = {};
    pendingCounts.forEach(row => {
      pending[row.type] = row.count;
    });

    return {
      isRunning: this.isRunning,
      pending,
      totalPending: Object.values(pending).reduce((sum, count) => sum + count, 0),
      lastSync: lastSync?.value || null,
      lastError: lastError?.value || null
    };
  }

  /**
   * Clear retry timeouts
   */
  cleanup() {
    this.retryTimeouts.forEach(timeoutId => clearTimeout(timeoutId));
    this.retryTimeouts.clear();
    this.isRunning = false;
  }
}

module.exports = SyncService;
