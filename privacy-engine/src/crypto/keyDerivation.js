const crypto = require('crypto');
const { promisify } = require('util');

const randomBytes = promisify(crypto.randomBytes);
const scrypt = promisify(crypto.scrypt);

// Constants for key derivation
const SCRYPT_PARAMS = {
    N: 32768,  // CPU/memory cost parameter (must be power of 2)
    r: 8,      // Block size parameter
    p: 1,      // Parallelization parameter
    maxmem: 64 * 1024 * 1024 // 64MB - limit memory to prevent DOS
};

const KEY_LENGTH = 32;           // 256 bits
const SALT_LENGTH = 32;          // 256 bits
const PEPPER_LENGTH = 32;        // 256 bits for additional entropy
const HASH_ALGORITHM = 'sha512'; // For key verification

/**
 * Derives a cryptographic key from a password using scrypt
 * Includes additional security measures and key verification
 */
class KeyDerivation {
    constructor() {
        this.pepper = null;
    }

    /**
     * Initialize with system-wide pepper
     * @param {Buffer} pepper - System-wide pepper for additional entropy
     */
    initialize(pepper) {
        if (!Buffer.isBuffer(pepper) || pepper.length !== PEPPER_LENGTH) {
            throw new Error(`Pepper must be a ${PEPPER_LENGTH}-byte buffer`);
        }
        this.pepper = pepper;
    }

    /**
     * Generate a new salt for key derivation
     */
    async generateSalt() {
        return await randomBytes(SALT_LENGTH);
    }

    /**
     * Derive a key from password with salt and pepper
     * @param {string} password - User password
     * @param {Buffer} salt - Random salt
     * @returns {Promise<{key: Buffer, verifier: Buffer}>} Derived key and verification hash
     */
    async deriveKey(password, salt) {
        if (!this.pepper) {
            throw new Error('KeyDerivation not initialized with pepper');
        }

        if (!password || typeof password !== 'string') {
            throw new Error('Invalid password');
        }

        if (!Buffer.isBuffer(salt) || salt.length !== SALT_LENGTH) {
            throw new Error(`Invalid salt: must be ${SALT_LENGTH} bytes`);
        }

        try {
            // Combine password with pepper for additional entropy
            const pepperedPassword = Buffer.concat([
                Buffer.from(password),
                this.pepper
            ]);

            // Derive key using scrypt with high work factor
            const derivedKey = await scrypt(
                pepperedPassword,
                salt,
                KEY_LENGTH,
                SCRYPT_PARAMS
            );

            // Create key verifier using a different hash
            const verifier = this.createKeyVerifier(derivedKey);

            return {
                key: derivedKey,
                verifier: verifier
            };
        } catch (error) {
            throw new Error(`Key derivation failed: ${error.message}`);
        }
    }

    /**
     * Create a verifier hash for a derived key
     * @param {Buffer} key - The derived key
     * @returns {Buffer} Verification hash
     */
    createKeyVerifier(key) {
        const hash = crypto.createHash(HASH_ALGORITHM);
        hash.update(key);
        hash.update(this.pepper);
        return hash.digest();
    }

    /**
     * Verify a derived key against its verifier
     * @param {Buffer} key - The derived key to verify
     * @param {Buffer} verifier - The original verifier hash
     * @returns {boolean} True if key is valid
     */
    verifyKey(key, verifier) {
        const computedVerifier = this.createKeyVerifier(key);
        return crypto.timingSafeEqual(computedVerifier, verifier);
    }

    /**
     * Rotate the system-wide pepper
     * This will invalidate all existing keys
     * @returns {Buffer} New pepper value
     */
    async rotatePepper() {
        const newPepper = await randomBytes(PEPPER_LENGTH);
        this.pepper = newPepper;
        return newPepper;
    }

    /**
     * Get scrypt parameters for key stretching
     * @returns {Object} Current scrypt parameters
     */
    getParameters() {
        return { ...SCRYPT_PARAMS };
    }
}

module.exports = new KeyDerivation();