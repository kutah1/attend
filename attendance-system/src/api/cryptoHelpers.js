// cryptoHelpers.js
// Utilities for encrypting and decrypting sensitive data using Web Crypto API

const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256; // bits
const KEY_FORMAT = 'jwk';
const CRYPTO_SALT = 'AttendanceApp'; // Used to derive consistent keys

/**
 * Generate a new encryption key
 * @returns {Promise<CryptoKey>} A new encryption key
 */
export const generateKey = async () => {
  try {
    return await window.crypto.subtle.generateKey(
      {
        name: ALGORITHM,
        length: KEY_LENGTH
      },
      true, // extractable
      ['encrypt', 'decrypt']
    );
  } catch (error) {
    console.error('Error generating encryption key:', error);
    throw new Error('Failed to generate encryption key');
  }
};

/**
 * Export a CryptoKey to a format that can be stored
 * @param {CryptoKey} key - The key to export
 * @returns {Promise<string>} The exported key as a string
 */
export const exportKey = async (key) => {
  try {
    const exportedKey = await window.crypto.subtle.exportKey(KEY_FORMAT, key);
    return JSON.stringify(exportedKey);
  } catch (error) {
    console.error('Error exporting encryption key:', error);
    throw new Error('Failed to export encryption key');
  }
};

/**
 * Import a key from its string representation
 * @param {string} keyStr - The key as a string
 * @returns {Promise<CryptoKey>} The imported key
 */
export const importKey = async (keyStr) => {
  try {
    const keyData = JSON.parse(keyStr);
    return await window.crypto.subtle.importKey(
      KEY_FORMAT,
      keyData,
      {
        name: ALGORITHM,
        length: KEY_LENGTH
      },
      false, // extractable
      ['encrypt', 'decrypt']
    );
  } catch (error) {
    console.error('Error importing encryption key:', error);
    throw new Error('Failed to import encryption key');
  }
};

/**
 * Generate a deterministic encryption key based on school ID and password
 * @param {string} schoolId - The unique school identifier
 * @param {string} password - The user's password or other secret
 * @returns {Promise<CryptoKey>} The derived encryption key
 */
export const deriveKeyFromCredentials = async (schoolId, password) => {
  try {
    // Create a consistent input for key derivation
    const encoder = new TextEncoder();
    const salt = encoder.encode(`${CRYPTO_SALT}:${schoolId}`);
    const keyMaterial = encoder.encode(password);
    
    // Import the password as a key
    const baseKey = await window.crypto.subtle.importKey(
      'raw',
      keyMaterial,
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    
    // Derive the actual encryption key
    return await window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt,
        iterations: 100000,
        hash: 'SHA-256'
      },
      baseKey,
      { name: ALGORITHM, length: KEY_LENGTH },
      true, // extractable
      ['encrypt', 'decrypt']
    );
  } catch (error) {
    console.error('Error deriving key from credentials:', error);
    throw new Error('Failed to derive encryption key');
  }
};

/**
 * Encrypt a JSON object
 * @param {CryptoKey} key - The encryption key
 * @param {Object} data - The data to encrypt
 * @returns {Promise<string>} The encrypted data as a base64 string
 */
export const encryptJSON = async (key, data) => {
  try {
    // Convert data to string
    const jsonString = JSON.stringify(data);
    const encoder = new TextEncoder();
    const plaintext = encoder.encode(jsonString);
    
    // Generate a random initialization vector (IV)
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    
    // Encrypt the data
    const ciphertext = await window.crypto.subtle.encrypt(
      {
        name: ALGORITHM,
        iv
      },
      key,
      plaintext
    );
    
    // Combine IV and ciphertext for storage
    const result = new Uint8Array(iv.length + ciphertext.byteLength);
    result.set(iv, 0);
    result.set(new Uint8Array(ciphertext), iv.length);
    
    // Convert to base64 for storage
    return btoa(String.fromCharCode(...result));
  } catch (error) {
    console.error('Error encrypting data:', error);
    throw new Error('Failed to encrypt data');
  }
};

/**
 * Decrypt an encrypted JSON string
 * @param {CryptoKey} key - The decryption key
 * @param {string} encryptedData - The encrypted data as a base64 string
 * @returns {Promise<Object>} The decrypted data
 */
export const decryptJSON = async (key, encryptedData) => {
  try {
    // Convert from base64
    const encryptedBytes = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));
    
    // Extract IV from the beginning of the data
    const iv = encryptedBytes.slice(0, 12);
    const ciphertext = encryptedBytes.slice(12);
    
    // Decrypt the data
    const decrypted = await window.crypto.subtle.decrypt(
      {
        name: ALGORITHM,
        iv
      },
      key,
      ciphertext
    );
    
    // Convert back to JSON
    const decoder = new TextDecoder();
    const jsonString = decoder.decode(decrypted);
    return JSON.parse(jsonString);
  } catch (error) {
    console.error('Error decrypting data:', error);
    throw new Error('Failed to decrypt data');
  }
};

/**
 * Test if the Web Crypto API is available
 * @returns {boolean} True if crypto is available, false otherwise
 */
export const isCryptoAvailable = () => {
  return window && window.crypto && window.crypto.subtle;
};

/**
 * Generate a SHA-256 hash of a string (for lookup purposes)
 * @param {string} text - The text to hash
 * @returns {Promise<string>} The hash as a hex string
 */
export const generateHash = async (text) => {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (error) {
    console.error('Error generating hash:', error);
    throw new Error('Failed to generate hash');
  }
};

export default {
  generateKey,
  exportKey,
  importKey,
  deriveKeyFromCredentials,
  encryptJSON,
  decryptJSON,
  isCryptoAvailable,
  generateHash
};
