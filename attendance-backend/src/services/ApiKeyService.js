const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

/**
 * Service for managing API key rotation and validation
 * Implements secure key rotation with overlap period for smooth transition
 */
class ApiKeyService {
  constructor(db) {
    this.db = db;
    this.keyCache = new Map();
    this.rotationInterval = 24 * 60 * 60 * 1000; // 24 hours
    this.overlapPeriod = 1 * 60 * 60 * 1000; // 1 hour
  }

  /**
   * Initialize the API key service
   */
  async initialize() {
    await this.createApiKeysTable();
    await this.scheduleKeyRotation();
    await this.loadKeysIntoCache();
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
  async generateApiKey(schoolId, description = '') {
    const keyId = uuidv4();
    const keySecret = crypto.randomBytes(32).toString('base64');
    const keyString = `${keyId}.${keySecret}`;
    const keyHash = this.hashApiKey(keySecret);
    
    const expiresAt = new Date(Date.now() + this.rotationInterval);

    await this.db.run(`
      INSERT INTO api_keys (id, key_hash, school_id, expires_at, description)
      VALUES (?, ?, ?, ?, ?)
    `, [keyId, keyHash, schoolId, expiresAt.toISOString(), description]);

    // Add to cache
    this.keyCache.set(keyId, {
      hash: keyHash,
      schoolId,
      expiresAt: expiresAt.toISOString()
    });

    return {
      keyId,
      key: keyString,
      expiresAt: expiresAt.toISOString()
    };
  }

  /**
   * Validate an API key
   */
  async validateApiKey(keyString) {
    try {
      const [keyId, keySecret] = keyString.split('.');
      
      // Check cache first
      const cachedKey = this.keyCache.get(keyId);
      if (!cachedKey) {
        return { isValid: false, reason: 'KEY_NOT_FOUND' };
      }

      // Verify key hash
      const keyHash = this.hashApiKey(keySecret);
      if (keyHash !== cachedKey.hash) {
        return { isValid: false, reason: 'INVALID_KEY' };
      }

      // Check expiration
      if (new Date(cachedKey.expiresAt) < new Date()) {
        return { isValid: false, reason: 'KEY_EXPIRED' };
      }

      // Update usage statistics
      await this.updateKeyUsage(keyId);

      return {
        isValid: true,
        schoolId: cachedKey.schoolId
      };

    } catch (error) {
      console.error('API key validation error:', error);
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

      // Reload cache
      await this.loadKeysIntoCache();

      return {
        newKey: newKey.key,
        expiresAt: newKey.expiresAt,
        oldKeysExpireAt: overlapExpiry.toISOString()
      };

    } catch (error) {
      await this.db.rollbackTransaction();
      throw error;
    }
  }

  /**
   * Schedule automatic key rotation
   */
  async scheduleKeyRotation() {
    // Check for schools needing rotation
    setInterval(async () => {
      try {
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
        console.error('Automatic key rotation failed:', error);
      }
    }, 60 * 60 * 1000); // Check every hour
  }

  /**
   * Load active keys into cache
   */
  async loadKeysIntoCache() {
    const activeKeys = await this.db.all(`
      SELECT id, key_hash, school_id, expires_at 
      FROM api_keys
      WHERE revoked_at IS NULL
        AND datetime(expires_at) > datetime('now')
    `);

    this.keyCache.clear();
    for (const key of activeKeys) {
      this.keyCache.set(key.id, {
        hash: key.key_hash,
        schoolId: key.school_id,
        expiresAt: key.expires_at
      });
    }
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
    return crypto
      .createHash('sha256')
      .update(keySecret)
      .digest('hex');
  }
}

module.exports = ApiKeyService;