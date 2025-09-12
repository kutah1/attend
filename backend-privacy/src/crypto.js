const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const randomBytes = promisify(crypto.randomBytes);

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // Recommended for GCM
const SALT_LENGTH = 16;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const SCRYPT_OPTIONS = {
    N: 32768, // CPU/memory cost factor
    r: 8,     // Block size
    p: 1,     // Parallelization factor
};

/**
 * Derives a cryptographic key from a password and salt using scrypt.
 * @param {string} password - The user-provided password.
 * @param {Buffer} salt - The salt for the key derivation.
 * @returns {Promise<Buffer>} The derived key.
 */
async function deriveKey(password, salt) {
    return await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
}

/**
 * Encrypts a buffer using AES-256-GCM.
 * @param {Buffer|string} data - The data to encrypt.
 * @param {string} password - The password to use for encryption.
 * @returns {Promise<string>} A base64 encoded string containing the salt, IV, auth tag, and encrypted data.
 */
async function encrypt(data, password) {
    const salt = await randomBytes(SALT_LENGTH);
    const iv = await randomBytes(IV_LENGTH);
    const key = await deriveKey(password, salt);

    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    // Format: salt:iv:tag:encrypted_data
    return `${salt.toString('base64')}:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypts a base64 encoded string using AES-256-GCM.
 * @param {string} encryptedString - The base64 encoded encrypted data string.
 * @param {string} password - The password to use for decryption.
 * @returns {Promise<string>} The decrypted data as a UTF-8 string.
 */
async function decrypt(encryptedString, password) {
    const parts = encryptedString.split(':');
    if (parts.length !== 4) {
        throw new Error("Invalid encrypted data format. Expected 'salt:iv:tag:data'.");
    }

    const [salt, iv, tag, encrypted] = parts.map(part => Buffer.from(part, 'base64'));

    if (salt.length !== SALT_LENGTH || iv.length !== IV_LENGTH || tag.length !== TAG_LENGTH) {
        throw new Error("Invalid encrypted data components length.");
    }

    const key = await deriveKey(password, salt);

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    try {
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        return decrypted.toString('utf8');
    } catch (err) {
        throw new Error("Decryption failed. The data may be corrupt or the password may be incorrect.");
    }
}

/**
 * Hashes a password using scrypt.
 * @param {string} password - The password to hash.
 * @returns {Promise<string>} A string containing the salt and hash.
 */
async function hashPassword(password) {
    const salt = await randomBytes(SALT_LENGTH);
    const hash = await scrypt(password, salt, 64, SCRYPT_OPTIONS);
    return `${salt.toString('base64')}:${hash.toString('base64')}`;
}

/**
 * Verifies a password against a hash.
 * @param {string} password - The password to verify.
 * @param {string} storedHash - The stored hash string.
 * @returns {Promise<boolean>} True if the password is correct.
 */
async function verifyPassword(password, storedHash) {
    const [salt, hash] = storedHash.split(':').map(part => Buffer.from(part, 'base64'));
    const newHash = await scrypt(password, salt, 64, SCRYPT_OPTIONS);
    return crypto.timingSafeEqual(hash, newHash);
}


module.exports = {
    encrypt,
    decrypt,
    deriveKey,
    hashPassword,
    verifyPassword,
};
