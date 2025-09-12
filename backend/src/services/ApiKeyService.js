const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const debug = require('debug')('attendance:api-key-service');

const KEY_ROTATION_INTERVAL = process.env.KEY_ROTATION_INTERVAL || 24 * 60 * 60 * 1000; // 24 hours
const KEY_OVERLAP_PERIOD = process.env.KEY_OVERLAP_PERIOD || 1 * 60 * 60 * 1000; // 1 hour
const KEY_PREFIX = 'att_';

/**
 * Service for managing API key rotation and validation
 * Implements secure key rotation with overlap period for smooth transition
 */
class ApiKeyService {
  constructor(db) {
    this.db = db;
    this.keyCache = new Map();
    this.rotationInterval = KEY_ROTATION_INTERVAL;
    this.overlapPeriod = KEY_OVERLAP_PERIOD;
    this.rotationTimer = null;
  }

  /**
   * Initialize the API key service
   */
  async initialize() {
    await this.createApiKeysTable();
    await this.loadKeysIntoCache();
    this.scheduleKeyRotation();
    debug('ApiKeyService initialized.');
  }

  /**
   * Create API keys table if it doesn't exist
   */
  async createApiKeysTable() {
    const sql = `
      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        key_hash TEXT NOT NULL,
        school_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        last_used_at TEXT,
        use_count INTEGER DEFAULT 0,
        description TEXT,
        FOREIGN KEY (school_id) REFERENCES schools_local(school_id) ON DELETE CASCADE
      )
    `;

    await this.db.run(sql);
    
    // Create indexes
    await this.db.run('CREATE INDEX IF NOT EXISTS idx_api_keys_school ON api_keys(school_id)');
    await this.db.run('CREATE INDEX IF NOT EXISTS idx_api_keys_expires ON api_keys(expires_at) WHERE revoked_at IS NULL');
  }

  /**
   * Generate a new API key
   */
  async generateApiKey(schoolId, description = '', expiresAt = null) {
    const keyId = KEY_PREFIX + uuidv4();
    const keySecret = crypto.randomBytes(32).toString('base64');
    const keyString = `${keyId}.${keySecret}`;
    const keyHash = this.hashApiKey(keySecret);
    
    const expiry = expiresAt || new Date(Date.now() + this.rotationInterval);

    await this.db.run(`
      INSERT INTO api_keys (id, key_hash, school_id, expires_at, description)
      VALUES (?, ?, ?, ?, ?)
    `, [keyId, keyHash, schoolId, expiry.toISOString(), description]);

    // Add to cache
    this.keyCache.set(keyId, {
      hash: keyHash,
      schoolId,
      expiresAt: expiry.toISOString()
    });

    debug(`Generated new API key ${keyId} for school ${schoolId}`);

    return {
      keyId,
      key: keyString,
      expiresAt: expiry.toISOString()
    };
  }

  /**
   * Validate an API key
   */
  async validateApiKey(keyString) {
    try {
      const [keyId, keySecret] = keyString.split('.');
      
      if (!keyId || !keySecret || !keyId.startsWith(KEY_PREFIX)) {
          return { isValid: false, reason: 'INVALID_KEY_FORMAT' };
      }

      // Check cache first
      const cachedKey = this.keyCache.get(keyId);
      if (!cachedKey) {
        debug(`Key ${keyId} not found in cache.`);
        return { isValid: false, reason: 'KEY_NOT_FOUND' };
      }

      // Verify key hash
      const keyHash = this.hashApiKey(keySecret);
      if (!crypto.timingSafeEqual(Buffer.from(keyHash), Buffer.from(cachedKey.hash))) {
        debug(`Invalid key hash for ${keyId}`);
        return { isValid: false, reason: 'INVALID_KEY' };
      }

      // Check expiration
      if (new Date(cachedKey.expiresAt) < new Date()) {
        debug(`Key ${keyId} expired at ${cachedKey.expiresAt}`);
        return { isValid: false, reason: 'KEY_EXPIRED' };
      }

      // Update usage statistics asynchronously
      this.updateKeyUsage(keyId).catch(err => debug('Error updating key usage:', err));

      return {
        isValid: true,
        schoolId: cachedKey.schoolId,
        keyId: keyId
      };

    } catch (error) {
      debug('API key validation error:', error);
      return { isValid: false, reason: 'VALIDATION_ERROR' };
    }
  }

  /**
   * Update key usage statistics
   */
  async updateKeyUsage(keyId) {
    await this.db.run(`
      UPDATE api_keys 
      SET use_count = use_count + 1,
          last_used_at = datetime('now')
      WHERE id = ?
    `, [keyId]);
  }

  /**
   * Rotate API keys for a school
   */
  async rotateSchoolKeys(schoolId) {
    try {
      // Begin transaction
      await this.db.beginTransaction();

      // Generate new key
      const newKey = await this.generateApiKey(schoolId, 'Rotated key');

      // Set expiration for old keys with overlap period
      const overlapExpiry = new Date(Date.now() + this.overlapPeriod);
      
      await this.db.run(`
        UPDATE api_keys
        SET expires_at = ?
        WHERE school_id = ?
          AND id != ?
          AND revoked_at IS NULL
          AND datetime(expires_at) > datetime('now')
      `, [overlapExpiry.toISOString(), schoolId, newKey.keyId]);

      await this.db.commitTransaction();

      // Reload cache for this school
      await this.loadKeysIntoCache(schoolId);

      debug(`Rotated keys for school ${schoolId}. New key: ${newKey.keyId}`);

      return {
        newKey: newKey.key,
        expiresAt: newKey.expiresAt,
        oldKeysExpireAt: overlapExpiry.toISOString()
      };

    } catch (error) {
      await this.db.rollbackTransaction();
      debug(`Error rotating keys for school ${schoolId}:`, error);
      throw error;
    }
  }

  /**
   * Schedule automatic key rotation
   */
  scheduleKeyRotation() {
    if (this.rotationTimer) {
        clearInterval(this.rotationTimer);
    }
    // Check for schools needing rotation
    this.rotationTimer = setInterval(async () => {
      try {
        debug('Running scheduled key rotation check...');
        const schools = await this.db.all(`
          SELECT DISTINCT school_id 
          FROM api_keys 
          WHERE datetime(expires_at) < datetime('now', '+1 day')
            AND revoked_at IS NULL
        `);

        for (const { school_id } of schools) {
          await this.rotateSchoolKeys(school_id);
        }
      } catch (error) {
        debug('Automatic key rotation failed:', error);
      }
    }, 60 * 60 * 1000); // Check every hour
  }

  /**
   * Load active keys into cache
   */
  async loadKeysIntoCache(schoolId = null) {
    let query = `
      SELECT id, key_hash, school_id, expires_at 
      FROM api_keys
      WHERE revoked_at IS NULL
        AND datetime(expires_at) > datetime('now')
    `;
    const params = [];
    if (schoolId) {
        query += ' AND school_id = ?';
        params.push(schoolId);
    }

    const activeKeys = await this.db.all(query, params);

    if (!schoolId) {
        this.keyCache.clear();
    }
    for (const key of activeKeys) {
      this.keyCache.set(key.id, {
        hash: key.key_hash,
        schoolId: key.school_id,
        expiresAt: key.expires_at
      });
    }
    debug(`Loaded ${activeKeys.length} keys into cache.`);
  }

  /**
   * Revoke an API key
   */
  async revokeApiKey(keyId, reason = '') {
    await this.db.run(`
      UPDATE api_keys
      SET revoked_at = datetime('now'),
          description = description || ' | Revoked: ' || ?
      WHERE id = ?
    `, [reason, keyId]);

    // Remove from cache
    this.keyCache.delete(keyId);
    debug(`Revoked API key ${keyId}`);
  }

  /**
   * List active keys for a school
   */
  async listSchoolKeys(schoolId) {
    return await this.db.all(`
      SELECT 
        id,
        created_at,
        expires_at,
        last_used_at,
        use_count,
        description
      FROM api_keys
      WHERE school_id = ?
        AND revoked_at IS NULL
      ORDER BY created_at DESC
    `, [schoolId]);
  }

  /**
   * Get key usage statistics
   */
  async getKeyStats(schoolId) {
    const stats = await this.db.get(`
      SELECT 
        COUNT(*) as total_keys,
        SUM(CASE WHEN datetime(expires_at) > datetime('now') AND revoked_at IS NULL THEN 1 ELSE 0 END) as active_keys,
        SUM(use_count) as total_uses,
        MAX(last_used_at) as last_used
      FROM api_keys
      WHERE school_id = ?
    `, [schoolId]);

    return {
      ...stats,
      cached_keys: this.keyCache.size
    };
  }

  /**
   * Hash an API key secret
   */
  hashApiKey(keySecret) {
    const salt = process.env.API_KEY_SALT;
    if (!salt) {
        throw new Error('API_KEY_SALT environment variable is not set.');
    }
    return crypto
      .createHmac('sha256', salt)
      .update(keySecret)
      .digest('hex');
  }

  /**
   * Clean up resources
   */
  shutdown() {
      if (this.rotationTimer) {
          clearInterval(this.rotationTimer);
          this.rotationTimer = null;
      }
      debug('ApiKeyService shut down.');
  }
}

module.exports = ApiKeyService;