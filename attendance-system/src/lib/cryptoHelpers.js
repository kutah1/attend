// cryptoHelpers.js
// WebCrypto implementation for AES-GCM encryption of PII data
// This ensures sensitive student data is encrypted at rest in the browser

const enc = new TextEncoder();
const dec = new TextDecoder();

/**
 * Generate a new AES-GCM 256-bit encryption key for a school
 * @returns {Promise<CryptoKey>} The generated crypto key
 */
export async function generateKey() {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true, // extractable
    ['encrypt', 'decrypt']
  );
}

/**
 * Export key to base64 format for backup or QR code sharing
 * @param {CryptoKey} key - The crypto key to export
 * @returns {Promise<string>} Base64 representation of the key
 */
export async function exportKey(key) {
  const raw = await crypto.subtle.exportKey('raw', key);
  return btoa(String.fromCharCode(...new Uint8Array(raw)));
}

/**
 * Import a key from base64 format
 * @param {string} base64 - Base64 representation of the key
 * @returns {Promise<CryptoKey>} The imported crypto key
 */
export async function importKey(base64) {
  const raw = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  return crypto.subtle.importKey(
    'raw', 
    raw, 
    { name: 'AES-GCM' }, 
    true, 
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt JSON data with AES-GCM
 * @param {object} data - The data to encrypt
 * @param {CryptoKey} key - The encryption key
 * @returns {Promise<{cipher: string, iv: string}>} Encrypted data with IV
 */
export async function encryptJSON(data, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = enc.encode(JSON.stringify(data));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  
  return {
    cipher: btoa(String.fromCharCode(...new Uint8Array(cipher))),
    iv: btoa(String.fromCharCode(...iv)),
    v: 1 // Version for future compatibility
  };
}

/**
 * Decrypt JSON data with AES-GCM
 * @param {{cipher: string, iv: string}} payload - The encrypted data
 * @param {CryptoKey} key - The decryption key
 * @returns {Promise<object>} Decrypted JSON data
 */
export async function decryptJSON(payload, key) {
  const cipherBytes = Uint8Array.from(atob(payload.cipher), c => c.charCodeAt(0));
  const ivBytes = Uint8Array.from(atob(payload.iv), c => c.charCodeAt(0));
  
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes }, 
    key, 
    cipherBytes
  );
  
  return JSON.parse(dec.decode(plainBuffer));
}
