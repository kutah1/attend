const crypto = require('crypto');
const { promisify } = require('util');
const keyDerivation = require('./keyDerivation');

const randomBytes = promisify(crypto.randomBytes);

// Encryption constants
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;            // 96 bits for GCM
const TAG_LENGTH = 16;           // 128 bits for auth tag
const AAD_LENGTH = 32;           // 256 bits for additional authenticated data
const VERSION = Buffer.from('02'); // Protocol version for future-proofing

/**
 * Secure encryption module with authenticated encryption
 * Implements AES-256-GCM with additional security measures
 */
class SecureEncryption {
    constructor() {
        this.initialized = false;
    }

    /**
     * Initialize encryption module
     * @param {Buffer} pepper - System-wide pepper for key derivation
     */
    async initialize(pepper) {
        await keyDerivation.initialize(pepper);
        this.initialized = true;
    }

    /**
     * Encrypt data with password
     * @param {Buffer} data - Data to encrypt
     * @param {string} password - Password for encryption
     * @returns {Promise<Buffer>} Encrypted data with metadata
     */
    async encrypt(data, password) {
        this.checkInitialization();

        if (!Buffer.isBuffer(data)) {
            throw new Error('Data must be a buffer');
        }

        try {
            // Generate fresh salt and IV for each encryption
            const salt = await keyDerivation.generateSalt();
            const iv = await randomBytes(IV_LENGTH);
            const aad = await randomBytes(AAD_LENGTH);

            // Derive key and get verifier
            const { key, verifier } = await keyDerivation.deriveKey(password, salt);

            // Create cipher with AAD
            const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
            cipher.setAAD(aad);

            // Encrypt data
            const encrypted = Buffer.concat([
                cipher.update(data),
                cipher.final()
            ]);

            // Get authentication tag
            const tag = cipher.getAuthTag();

            // Combine all components:
            // [Version][Salt][IV][AAD][Tag][Verifier][Encrypted]
            return Buffer.concat([
                VERSION,
                salt,
                iv,
                aad,
                tag,
                verifier,
                encrypted
            ]);

        } catch (error) {
            throw new Error(`Encryption failed: ${error.message}`);
        }
    }

    /**
     * Decrypt data with password
     * @param {Buffer} encryptedData - Encrypted data buffer
     * @param {string} password - Password for decryption
     * @returns {Promise<Buffer>} Decrypted data
     */
    async decrypt(encryptedData, password) {
        this.checkInitialization();

        if (!Buffer.isBuffer(encryptedData)) {
            throw new Error('Encrypted data must be a buffer');
        }

        try {
            // Extract components
            let offset = 0;
            
            // Check version
            const version = encryptedData.slice(offset, offset + 1);
            offset += 1;
            
            if (!version.equals(VERSION)) {
                throw new Error('Unsupported encryption version');
            }

            // Extract encryption components
            const salt = encryptedData.slice(offset, offset + keyDerivation.SALT_LENGTH);
            offset += keyDerivation.SALT_LENGTH;

            const iv = encryptedData.slice(offset, offset + IV_LENGTH);
            offset += IV_LENGTH;

            const aad = encryptedData.slice(offset, offset + AAD_LENGTH);
            offset += AAD_LENGTH;

            const tag = encryptedData.slice(offset, offset + TAG_LENGTH);
            offset += TAG_LENGTH;

            const verifier = encryptedData.slice(offset, offset + 64); // SHA-512 is 64 bytes
            offset += 64;

            const encrypted = encryptedData.slice(offset);

            // Derive key and verify
            const { key } = await keyDerivation.deriveKey(password, salt);
            
            if (!keyDerivation.verifyKey(key, verifier)) {
                throw new Error('Invalid password or corrupted data');
            }

            // Create decipher
            const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
            decipher.setAAD(aad);
            decipher.setAuthTag(tag);

            // Decrypt
            return Buffer.concat([
                decipher.update(encrypted),
                decipher.final()
            ]);

        } catch (error) {
            throw new Error(`Decryption failed: ${error.message}`);
        }
    }

    /**
     * Check if module is properly initialized
     */
    checkInitialization() {
        if (!this.initialized) {
            throw new Error('SecureEncryption not initialized');
        }
    }

    /**
     * Get encryption parameters and version info
     */
    getParameters() {
        return {
            version: VERSION.toString('hex'),
            algorithm: ALGORITHM,
            keyDerivation: keyDerivation.getParameters()
        };
    }
}

module.exports = new SecureEncryption();