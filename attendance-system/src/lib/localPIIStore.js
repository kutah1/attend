// localPIIStore.js
// Secure local storage for PII data using encryption and localForage
import localforage from 'localforage';
import { encryptJSON, decryptJSON, importKey, generateKey, exportKey } from './cryptoHelpers';

// Configure localForage for our app
localforage.config({ 
  name: 'attendanceApp',
  description: 'Local storage for attendance app'
});

// In-memory key to avoid storing the encryption key persistently
let schoolKey = null;

/**
 * Initialize the school encryption key
 * @param {string} [existingBase64Key] - Optional existing key in base64 format
 * @returns {Promise<string>} The base64 representation of the key for backup
 */
export async function initSchoolKey(existingBase64Key) {
  try {
    // If we're passing in an existing key
    if (existingBase64Key) {
      schoolKey = await importKey(existingBase64Key);
      return existingBase64Key;
    } 
    // Otherwise generate a new key
    else {
      schoolKey = await generateKey();
      return await exportKey(schoolKey);
    }
  } catch (error) {
    console.error('Failed to initialize school key:', error);
    throw new Error('Encryption key initialization failed');
  }
}

/**
 * Check if the school key is already initialized
 * @returns {boolean} Whether the key exists in memory
 */
export function hasSchoolKey() {
  return schoolKey !== null;
}

/**
 * Save PII data to encrypted local storage
 * @param {string} key - Storage key
 * @param {any} value - Data to encrypt and store
 * @returns {Promise<void>}
 */
export async function savePII(key, value) {
  if (!schoolKey) {
    throw new Error('School encryption key not initialized');
  }
  
  try {
    const encrypted = await encryptJSON(value, schoolKey);
    await localforage.setItem(key, encrypted);
  } catch (error) {
    console.error(`Failed to save encrypted data for key ${key}:`, error);
    throw new Error('Failed to save encrypted data');
  }
}

/**
 * Load and decrypt PII data from local storage
 * @param {string} key - Storage key
 * @returns {Promise<any>} Decrypted data or null if not found
 */
export async function loadPII(key) {
  if (!schoolKey) {
    throw new Error('School encryption key not initialized');
  }
  
  try {
    const encrypted = await localforage.getItem(key);
    if (!encrypted) return null;
    return await decryptJSON(encrypted, schoolKey);
  } catch (error) {
    console.error(`Failed to load/decrypt data for key ${key}:`, error);
    throw new Error('Failed to load encrypted data');
  }
}

/**
 * Clear all PII data from local storage
 * @returns {Promise<void>}
 */
export async function clearAllPII() {
  try {
    await localforage.clear();
  } catch (error) {
    console.error('Failed to clear local PII store:', error);
    throw new Error('Failed to clear PII data');
  }
}
