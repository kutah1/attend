const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);
const randomBytes = promisify(crypto.randomBytes);

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

/**
 * Derives a cryptographic key from a password and salt.
 * @param {string} password - The user-provided password.
 * @param {Buffer} salt - The salt for the key derivation.
 * @returns {Promise<Buffer>} The derived key.
 */
async function deriveKey(password, salt) {
    return await scrypt(password, salt, KEY_LENGTH);
}

/**
 * Encrypts a buffer using AES-256-GCM.
 * @param {Buffer} data - The data to encrypt.
 * @param {string} password - The password to use for encryption.
 * @returns {Promise<Buffer>} The encrypted data, including salt, IV, and auth tag.
 */
async function encrypt(data, password) {
    const salt = await randomBytes(SALT_LENGTH);
    const iv = await randomBytes(IV_LENGTH);
    const key = await deriveKey(password, salt);

    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
    const tag = cipher.getAuthTag();

    return Buffer.concat([salt, iv, tag, encrypted]);
}

/**
 * Decrypts a buffer using AES-256-GCM.
 * @param {Buffer} encryptedData - The encrypted data.
 * @param {string} password - The password to use for decryption.
 * @returns {Promise<Buffer>} The decrypted data.
 */
async function decrypt(encryptedData, password) {
    const salt = encryptedData.slice(0, SALT_LENGTH);
    const iv = encryptedData.slice(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
    const tag = encryptedData.slice(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + TAG_LENGTH);
    const encrypted = encryptedData.slice(SALT_LENGTH + IV_LENGTH + TAG_LENGTH);

    const key = await deriveKey(password, salt);

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

module.exports = {
    encrypt,
    decrypt,
    deriveKey,
};
