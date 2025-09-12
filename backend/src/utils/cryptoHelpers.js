const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * Cryptographic utilities for privacy-preserving tokenization
 * Handles salt generation, token creation, and secure hashing
 */
class CryptoHelpers {
  constructor(saltFilePath) {
    this.saltFilePath = saltFilePath;
    this.algorithm = 'sha256';
    this.saltLength = 32; // 256 bits
    this._salt = null;
  }

  /**
   * Get or generate the school-specific salt
   * Salt is generated once per school and stored securely
   */
  async getSalt() {
    if (this._salt) {
      return this._salt;
    }

    try {
      // Try to read existing salt file
      if (fs.existsSync(this.saltFilePath)) {
        const saltData = fs.readFileSync(this.saltFilePath, 'utf8');
        this._salt = Buffer.from(saltData.trim(), 'base64');
        
        if (this._salt.length !== this.saltLength) {
          throw new Error('Invalid salt length in existing file');
        }
        
        console.log('✓ Loaded existing salt from', this.saltFilePath);
        return this._salt;
      }

      // Generate new salt
      this._salt = crypto.randomBytes(this.saltLength);
      
      // Ensure directory exists
      const saltDir = path.dirname(this.saltFilePath);
      if (!fs.existsSync(saltDir)) {
        fs.mkdirSync(saltDir, { recursive: true });
      }
      
      // Write salt to file with secure permissions
      fs.writeFileSync(this.saltFilePath, this._salt.toString('base64'), { mode: 0o600 });
      
      console.log('✓ Generated new salt and saved to', this.saltFilePath);
      return this._salt;
      
    } catch (error) {
      console.error('❌ Error handling salt:', error.message);
      throw new Error(`Failed to handle salt: ${error.message}`);
    }
  }

  /**
   * Generate deterministic token from input data
   * Uses HMAC-SHA256 for cryptographic security
   */
  async generateToken(input, prefix = '') {
    if (!input || typeof input !== 'string') {
      throw new Error('Input must be a non-empty string');
    }

    const salt = await this.getSalt();
    const data = prefix ? `${prefix}:${input}` : input;
    
    const hmac = crypto.createHmac(this.algorithm, salt);
    hmac.update(data, 'utf8');
    
    return hmac.digest('hex');
  }

  /**
   * Generate student token from local ID
   */
  async generateStudentToken(localId) {
    return this.generateToken(localId, 'student');
  }

  /**
   * Generate class token from class name
   */
  async generateClassToken(className) {
    return this.generateToken(className, 'class');
  }

  /**
   * Generate attributes hash for change detection
   * Combines all relevant student attributes into a hash
   */
  async generateAttributesHash(attributes) {
    const sortedKeys = Object.keys(attributes).sort();
    const normalizedData = sortedKeys
      .map(key => `${key}:${attributes[key]}`)
      .join('|');
    
    return this.generateToken(normalizedData, 'attr');
  }

  /**
   * Secure comparison of two strings (timing attack resistant)
   */
  secureCompare(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') {
      return false;
    }
    
    if (a.length !== b.length) {
      return false;
    }
    
    return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  }

  /**
   * Validate token format (hex string of expected length)
   */
  isValidToken(token) {
    if (typeof token !== 'string') return false;
    
    // SHA256 produces 64 character hex string
    const expectedLength = 64;
    if (token.length !== expectedLength) return false;
    
    // Check if it's valid hex
    return /^[a-f0-9]+$/.test(token);
  }

  /**
   * Clear cached salt (for testing or salt rotation)
   */
  clearSaltCache() {
    this._salt = null;
  }

  /**
   * Rotate salt (backup old, generate new)
   * WARNING: This will invalidate all existing tokens!
   */
  async rotateSalt() {
    if (fs.existsSync(this.saltFilePath)) {
      const backupPath = `${this.saltFilePath}.backup.${Date.now()}`;
      fs.copyFileSync(this.saltFilePath, backupPath);
      console.log('✓ Backed up old salt to', backupPath);
    }
    
    this.clearSaltCache();
    fs.unlinkSync(this.saltFilePath);
    
    console.log('⚠️  Generating new salt - all existing tokens will be invalidated!');
    await this.getSalt();
  }
}

module.exports = CryptoHelpers;
