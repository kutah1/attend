const crypto = require('crypto');
const { promisify } = require('util');
const secureEncryption = require('./secureEncryption');

const randomBytes = promisify(crypto.randomBytes);

/**
 * Secure data transformer for PII (Personally Identifiable Information)
 * Handles tokenization, encryption, and secure data transformation
 */
class PIITransformer {
    constructor(options = {}) {
        this.tokenSalt = null;
        this.deterministicSalt = null;
        this.options = {
            hashAlgorithm: 'sha256',
            tokenLength: 32,
            ...options
        };
    }

    /**
     * Initialize transformer with required salts
     * @param {Buffer} tokenSalt - Salt for token generation
     * @param {Buffer} deterministicSalt - Salt for deterministic encryption
     */
    async initialize(tokenSalt, deterministicSalt) {
        if (!Buffer.isBuffer(tokenSalt) || !Buffer.isBuffer(deterministicSalt)) {
            throw new Error('Salts must be buffers');
        }

        this.tokenSalt = tokenSalt;
        this.deterministicSalt = deterministicSalt;
    }

    /**
     * Generate a deterministic token for a value
     * @param {string} value - Value to tokenize
     * @param {string} context - Context for token generation (e.g., 'student', 'class')
     * @returns {string} Deterministic token
     */
    generateToken(value, context) {
        if (!this.tokenSalt) {
            throw new Error('PIITransformer not initialized');
        }

        const hash = crypto.createHash(this.options.hashAlgorithm);
        hash.update(this.tokenSalt);
        hash.update(context || '');
        hash.update(value);
        
        return hash.digest('hex');
    }

    /**
     * Transform PII data for storage
     * @param {Object} data - Data object containing PII
     * @param {string} password - Encryption password
     * @returns {Promise<Object>} Transformed data with tokens
     */
    async transformData(data, password) {
        if (!this.tokenSalt || !this.deterministicSalt) {
            throw new Error('PIITransformer not initialized');
        }

        const transformed = { ...data };
        const piiFields = new Set();

        // Generate tokens for indexed fields
        if (data.studentId) {
            transformed.student_token = this.generateToken(data.studentId, 'student');
            delete transformed.studentId;
            piiFields.add('studentId');
        }

        if (data.className) {
            transformed.class_token = this.generateToken(data.className, 'class');
            delete transformed.className;
            piiFields.add('className');
        }

        // Encrypt sensitive fields
        const sensitiveData = {};
        for (const [key, value] of Object.entries(data)) {
            if (this.isSensitiveField(key) && value !== undefined) {
                sensitiveData[key] = value;
                delete transformed[key];
                piiFields.add(key);
            }
        }

        if (Object.keys(sensitiveData).length > 0) {
            const encryptedData = await this.encryptSensitiveData(sensitiveData, password);
            transformed.encrypted_data = encryptedData.toString('base64');
        }

        // Store metadata about transformed fields
        transformed.pii_fields = Array.from(piiFields);
        transformed.transformed_at = new Date().toISOString();

        return transformed;
    }

    /**
     * Restore PII data from transformed format
     * @param {Object} transformed - Transformed data object
     * @param {string} password - Decryption password
     * @returns {Promise<Object>} Original data with PII
     */
    async restoreData(transformed, password) {
        if (!transformed.pii_fields) {
            return transformed; // Nothing to restore
        }

        const restored = { ...transformed };

        // Restore encrypted data
        if (transformed.encrypted_data) {
            const encryptedBuffer = Buffer.from(transformed.encrypted_data, 'base64');
            const decrypted = await secureEncryption.decrypt(encryptedBuffer, password);
            const sensitiveData = JSON.parse(decrypted.toString());
            
            Object.assign(restored, sensitiveData);
            delete restored.encrypted_data;
        }

        // Remove metadata fields
        delete restored.pii_fields;
        delete restored.transformed_at;

        return restored;
    }

    /**
     * Check if a field contains sensitive data
     * @param {string} fieldName - Name of the field
     * @returns {boolean} True if field is sensitive
     */
    isSensitiveField(fieldName) {
        const sensitivePatterns = [
            /name/i,
            /email/i,
            /phone/i,
            /address/i,
            /dob/i,
            /birth/i,
            /ssn/i,
            /social/i,
            /passport/i,
            /license/i,
            /contact/i
        ];

        return sensitivePatterns.some(pattern => pattern.test(fieldName));
    }

    /**
     * Encrypt sensitive data object
     * @param {Object} sensitiveData - Object containing sensitive fields
     * @param {string} password - Encryption password
     * @returns {Promise<Buffer>} Encrypted data
     */
    async encryptSensitiveData(sensitiveData, password) {
        const dataBuffer = Buffer.from(JSON.stringify(sensitiveData));
        return await secureEncryption.encrypt(dataBuffer, password);
    }

    /**
     * Generate new salts
     * @returns {Promise<{tokenSalt: Buffer, deterministicSalt: Buffer}>} New salts
     */
    async generateNewSalts() {
        const tokenSalt = await randomBytes(32);
        const deterministicSalt = await randomBytes(32);
        return { tokenSalt, deterministicSalt };
    }

    /**
     * Rotate salts and re-encrypt data
     * @param {Object[]} data - Array of data objects to transform
     * @param {string} password - Encryption password
     * @returns {Promise<Object[]>} Transformed data with new tokens
     */
    async rotateSalts(data, password) {
        const { tokenSalt, deterministicSalt } = await this.generateNewSalts();
        
        // Store old salts for verification
        const oldTokenSalt = this.tokenSalt;
        const oldDeterministicSalt = this.deterministicSalt;

        // Set new salts
        this.tokenSalt = tokenSalt;
        this.deterministicSalt = deterministicSalt;

        // Transform all data with new salts
        const transformed = await Promise.all(
            data.map(item => this.transformData(item, password))
        );

        return {
            transformed,
            oldSalts: {
                tokenSalt: oldTokenSalt,
                deterministicSalt: oldDeterministicSalt
            },
            newSalts: {
                tokenSalt,
                deterministicSalt
            }
        };
    }
}

module.exports = new PIITransformer();