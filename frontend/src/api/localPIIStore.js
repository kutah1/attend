// localPIIStore.js
// Secure local storage for PII data with encryption

import localForage from 'localforage';
import * as crypto from './cryptoHelpers';

// Set up localForage instance
const PIIStore = localForage.createInstance({
  name: 'attendance-pii-store',
  description: 'Encrypted storage for attendance app PII data'
});

// In-memory cache of the encryption key to avoid repeated key derivation
let encryptionKey = null;

/**
 * Initialize or retrieve the school encryption key
 * @param {string} schoolId - Unique identifier for the school
 * @param {string} password - Password or passphrase to derive key
 * @returns {Promise<CryptoKey>} The encryption key
 */
export const initSchoolKey = async (schoolId, password) => {
  try {
    // Check if crypto is available
    if (!crypto.isCryptoAvailable()) {
      throw new Error('Web Crypto API is not available in this browser');
    }
    
    // Check if we already have the key in memory
    if (encryptionKey) {
      return encryptionKey;
    }
    
    // Try to get stored key
    const storedKeyString = await PIIStore.getItem(`key_${schoolId}`);
    if (storedKeyString) {
      try {
        // Import the stored key
        encryptionKey = await crypto.importKey(storedKeyString);
        return encryptionKey;
      } catch (e) {
        console.warn('Failed to import stored key, will generate a new one:', e);
        // Continue to generate a new key
      }
    }
    
    // Derive key from credentials
    encryptionKey = await crypto.deriveKeyFromCredentials(schoolId, password);
    
    // Store the key for future use
    const exportedKey = await crypto.exportKey(encryptionKey);
    await PIIStore.setItem(`key_${schoolId}`, exportedKey);
    
    return encryptionKey;
  } catch (error) {
    console.error('Error initializing school key:', error);
    throw new Error('Failed to initialize encryption key');
  }
};

/**
 * Save encrypted PII data for a student
 * @param {string} studentId - The student identifier
 * @param {Object} piiData - The PII data to encrypt and store
 * @returns {Promise<void>}
 */
export const savePII = async (studentId, piiData) => {
  try {
    if (!encryptionKey) {
      throw new Error('Encryption key not initialized. Call initSchoolKey first.');
    }
    
    // Encrypt the PII data
    const encryptedData = await crypto.encryptJSON(encryptionKey, piiData);
    
    // Store with student ID
    await PIIStore.setItem(`pii_${studentId}`, encryptedData);
  } catch (error) {
    console.error(`Error saving PII data for student ${studentId}:`, error);
    throw new Error('Failed to save encrypted PII data');
  }
};

/**
 * Retrieve and decrypt PII data for a student
 * @param {string} studentId - The student identifier
 * @returns {Promise<Object|null>} The decrypted PII data or null if not found
 */
export const loadPII = async (studentId) => {
  try {
    if (!encryptionKey) {
      throw new Error('Encryption key not initialized. Call initSchoolKey first.');
    }
    
    // Get the encrypted data
    const encryptedData = await PIIStore.getItem(`pii_${studentId}`);
    if (!encryptedData) {
      return null;
    }
    
    // Decrypt the data
    return await crypto.decryptJSON(encryptionKey, encryptedData);
  } catch (error) {
    console.error(`Error loading PII data for student ${studentId}:`, error);
    throw new Error('Failed to load encrypted PII data');
  }
};

/**
 * Delete PII data for a student
 * @param {string} studentId - The student identifier
 * @returns {Promise<void>}
 */
export const deletePII = async (studentId) => {
  try {
    await PIIStore.removeItem(`pii_${studentId}`);
  } catch (error) {
    console.error(`Error deleting PII data for student ${studentId}:`, error);
    throw new Error('Failed to delete PII data');
  }
};

/**
 * Get list of all student IDs that have PII data
 * @returns {Promise<string[]>} List of student IDs
 */
export const listStoredPIIIds = async () => {
  try {
    const keys = await PIIStore.keys();
    return keys
      .filter(key => key.startsWith('pii_'))
      .map(key => key.replace('pii_', ''));
  } catch (error) {
    console.error('Error listing stored PII IDs:', error);
    throw new Error('Failed to list stored PII data');
  }
};

/**
 * Save a batch of PII data for multiple students
 * @param {Object} piiDataMap - Map of student IDs to PII data
 * @returns {Promise<void>}
 */
export const saveBatchPII = async (piiDataMap) => {
  try {
    if (!encryptionKey) {
      throw new Error('Encryption key not initialized. Call initSchoolKey first.');
    }
    
    // Process each student's PII data
    const savePromises = Object.entries(piiDataMap).map(async ([studentId, piiData]) => {
      const encryptedData = await crypto.encryptJSON(encryptionKey, piiData);
      return PIIStore.setItem(`pii_${studentId}`, encryptedData);
    });
    
    await Promise.all(savePromises);
  } catch (error) {
    console.error('Error saving batch PII data:', error);
    throw new Error('Failed to save batch encrypted PII data');
  }
};

/**
 * Load PII data for multiple students
 * @param {string[]} studentIds - Array of student IDs
 * @returns {Promise<Object>} Map of student IDs to their PII data
 */
export const loadBatchPII = async (studentIds) => {
  try {
    if (!encryptionKey) {
      throw new Error('Encryption key not initialized. Call initSchoolKey first.');
    }
    
    const result = {};
    
    // Process each student ID
    const loadPromises = studentIds.map(async (studentId) => {
      const encryptedData = await PIIStore.getItem(`pii_${studentId}`);
      if (encryptedData) {
        result[studentId] = await crypto.decryptJSON(encryptionKey, encryptedData);
      } else {
        result[studentId] = null;
      }
    });
    
    await Promise.all(loadPromises);
    return result;
  } catch (error) {
    console.error('Error loading batch PII data:', error);
    throw new Error('Failed to load batch encrypted PII data');
  }
};

/**
 * Clear all PII data from storage (dangerous operation)
 * @returns {Promise<void>}
 */
export const clearAllPII = async () => {
  try {
    await PIIStore.clear();
    encryptionKey = null;
  } catch (error) {
    console.error('Error clearing all PII data:', error);
    throw new Error('Failed to clear PII data store');
  }
};

export default {
  initSchoolKey,
  savePII,
  loadPII,
  deletePII,
  listStoredPIIIds,
  saveBatchPII,
  loadBatchPII,
  clearAllPII
};
