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
   * Initialize sync service with user session and validate environment
   */
  async initialize(accessToken) {
    if (!accessToken) {
      throw new Error('Access token required for sync operations');
    }

    try {
      // Validate database state
      const dbHealth = await this.localDb.healthCheck();
      if (!dbHealth.isHealthy) {
        throw new Error(`Local database unhealthy: ${dbHealth.error}`);
      }

      // Set up Supabase session
      this.supabaseService.setUserSession(accessToken);
      
      // Verify connection and permissions with retry
      const connectionTest = await this.withRetry(async () => {
        const test = await this.supabaseService.testConnection(accessToken);
        if (test.user.status !== 'connected') {
          throw new Error(`User connection failed: ${test.user.error || 'Unknown error'}`);
        }
        return test;
      });

      // Initialize sync metadata
      await this.initializeSyncMetadata();

      // Clear any orphaned timeouts
      this.cleanup();

      // Resume any pending retries
      await this.resumePendingRetries();

      console.log('✓ Sync service initialized successfully');
      
      return {
        status: 'initialized',
        connection: connectionTest,
        pendingItems: await this.getPendingSyncCounts()
      };

    } catch (error) {
      const enhancedError = new Error(`Sync service initialization failed: ${error.message}`);
      enhancedError.originalError = error;
      enhancedError.code = 'SYNC_INIT_FAILED';
      throw enhancedError;
    }
  }

  /**
   * Initialize sync metadata tables and recover state
   */
  async initializeSyncMetadata() {
    // Ensure metadata table exists and is accessible
    await this.localDb.run(`
      CREATE TABLE IF NOT EXISTS sync_metadata (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Initialize default metadata if not exists
    const defaults = {
      'sync_version': '1.0',
      'last_health_check': new Date().toISOString(),
      'sync_enabled': 'true'
    };

    for (const [key, value] of Object.entries(defaults)) {
      await this.localDb.run(`
        INSERT OR IGNORE INTO sync_metadata (key, value)
        VALUES (?, ?)
      `, [key, value]);
    }

    // Clean up any stale state
    await this.localDb.run(`
      UPDATE outbox
      SET synced_at = NULL,
          attempts = attempts + 1,
          last_error = 'Service restart detected'
      WHERE synced_at IS NULL
        AND last_attempt_at IS NOT NULL
        AND attempts < ?
    `, [this.config.sync.maxRetryAttempts]);
  }

  /**
   * Resume pending retry operations after service restart
   */
  async resumePendingRetries() {
    const pendingItems = await this.localDb.all(`
      SELECT id, type, attempts, last_attempt_at
      FROM outbox
      WHERE synced_at IS NULL
        AND attempts > 0
        AND attempts < ?
    `, [this.config.sync.maxRetryAttempts]);

    for (const item of pendingItems) {
      const backoffMs = Math.min(
        this.config.sync.maxBackoffMs,
        1000 * Math.pow(this.config.sync.backoffMultiplier, item.attempts)
      );

      this.scheduleRetry(item.id, backoffMs);
    }

    console.log(`Resumed ${pendingItems.length} pending retry operations`);
  }

  /**
   * Get counts of pending sync items by type
   */
  async getPendingSyncCounts() {
    const counts = await this.localDb.all(`
      SELECT type, COUNT(*) as count
      FROM outbox
      WHERE synced_at IS NULL
      GROUP BY type
    `);

    return counts.reduce((acc, row) => {
      acc[row.type] = row.count;
      return acc;
    }, {});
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
   * Process a batch of outbox items with transaction support
   */
  async processBatch(type, batch) {
    // Begin transaction
    await this.localDb.beginTransaction();
    
    try {
      // Verify data integrity before sync
      await this.verifyDataIntegrity(type, batch);

      // Prepare cloud data with validation
      const cloudRecords = await Promise.all(batch.map(async item => {
        try {
          const payload = JSON.parse(item.payload);
          
          // Validate payload schema
          await this.validatePayload(type, payload);
          
          // Prepare record based on type
          if (type === 'student') {
            return this.prepareStudentForCloud(payload);
          } else if (type === 'attendance') {
            return this.prepareAttendanceForCloud(payload);
          } else if (type === 'class') {
            return this.prepareClassForCloud(payload);
          }
          
          throw new Error(`Unknown sync type: ${type}`);
        } catch (error) {
          // Log individual record errors but continue processing
          console.error(`Error preparing record ${item.id}:`, error);
          throw error;
        }
      }));

      // Send to cloud with retry and circuit breaker
      let cloudResult;
      try {
        if (type === 'student') {
          cloudResult = await this.withRetry(() => 
            this.supabaseService.upsertStudents(cloudRecords)
          );
        } else if (type === 'attendance') {
          cloudResult = await this.withRetry(() => 
            this.supabaseService.insertAttendanceRecords(cloudRecords)
          );
        } else if (type === 'class') {
          // Classes are embedded in student records
          cloudResult = [];
        }
      } catch (error) {
        // Handle specific cloud errors
        if (error.code === 'DUPLICATE_RECORD') {
          // Handle duplicate records gracefully
          console.warn('Duplicate records detected:', error.details);
          cloudResult = error.partialResult || [];
        } else {
          throw error;
        }
      }

      // Verify cloud sync success
      if (!this.verifySyncResult(cloudResult, cloudRecords)) {
        throw new Error('Cloud sync verification failed');
      }

      // Mark as synced within transaction
      await this.markBatchSynced(batch);

      // Commit transaction
      await this.localDb.commitTransaction();
      
      return cloudResult;

    } catch (error) {
      // Rollback transaction on any error
      await this.localDb.rollbackTransaction();
      
      // Enhance error with context
      const enhancedError = new Error(`Batch sync failed: ${error.message}`);
      enhancedError.originalError = error;
      enhancedError.batchIds = batch.map(item => item.id);
      enhancedError.type = type;
      
      throw enhancedError;
    }
  }

  /**
   * Verify data integrity before sync
   */
  async verifyDataIntegrity(type, batch) {
    for (const item of batch) {
      const payload = JSON.parse(item.payload);
      
      if (type === 'student') {
        // Verify student exists in local database
        const student = await this.localDb.get(
          'SELECT student_token FROM students_local WHERE student_token = ?',
          [payload.student_token]
        );
        if (!student) {
          throw new Error(`Student ${payload.student_token} not found in local database`);
        }
      } else if (type === 'attendance') {
        // Verify student and date validity
        const student = await this.localDb.get(
          'SELECT student_token FROM students_local WHERE student_token = ?',
          [payload.student_token]
        );
        if (!student) {
          throw new Error(`Student ${payload.student_token} not found for attendance record`);
        }
        
        // Validate date format and range
        const date = new Date(payload.att_date);
        if (isNaN(date.getTime())) {
          throw new Error(`Invalid attendance date: ${payload.att_date}`);
        }
      }
    }
  }

  /**
   * Validate payload schema
   */
  async validatePayload(type, payload) {
    const requiredFields = {
      student: ['student_token', 'status'],
      attendance: ['student_token', 'att_date', 'status'],
      class: ['class_token', 'class_name']
    };

    const fields = requiredFields[type];
    if (!fields) {
      throw new Error(`Unknown type: ${type}`);
    }

    for (const field of fields) {
      if (!payload[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
  }

  /**
   * Verify sync result matches expectations
   */
  verifySyncResult(result, records) {
    if (!Array.isArray(result)) {
      return false;
    }
    
    // Basic length check
    if (result.length !== records.length) {
      console.error(`Sync result count mismatch: expected ${records.length}, got ${result.length}`);
      return false;
    }

    // Verify each record has required fields
    return result.every(record => {
      return record && record.id && !record.error;
    });
  }

  /**
   * Retry helper with exponential backoff
   */
  async withRetry(operation, maxAttempts = 3) {
    let lastError;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        
        if (attempt < maxAttempts) {
          const delay = Math.min(
            this.config.sync.maxBackoffMs,
            1000 * Math.pow(2, attempt - 1)
          );
          
          console.warn(`Retry attempt ${attempt} failed, waiting ${delay}ms:`, error.message);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    throw lastError;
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
