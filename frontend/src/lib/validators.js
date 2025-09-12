// validators.js
// Validation helpers to ensure data safety and prevent PII leakage

/**
 * Valid attendance status values
 * @type {readonly string[]}
 */
export const STATUS = ['present', 'absent', 'late', 'excused'];

/**
 * Valid session types
 * @type {readonly string[]}
 */
export const SESSIONS = ['morning', 'afternoon', 'evening'];

/**
 * Patterns that might indicate sensitive information
 * These patterns help prevent accidental inclusion of PII or health data
 * in note fields that will be synced to the cloud
 */
const sensitivePatterns = [
  // Health condition patterns
  /\b(hiv|pregnan|asthma|diabet|sickle|epilep|covid)\b/i,
  
  // Phone number patterns (Ghana and general)
  /\b0\d{9}\b/,
  /\b\d{3}[- ]?\d{3}[- ]?\d{4}\b/,
  
  // Address patterns
  /\b(gps[- ]?address|house\s?no\.?)\b/i,
  /\b(p\.?o\.?\s*box)\b/i,
  
  // ID number patterns
  /\b(id|passport|license)\s*#?\s*[:=]\s*\w+\b/i,
  
  // Email patterns
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/
];

/**
 * Check if a value is within an allowed set of values
 * @param {string} val - Value to check
 * @param {readonly string[]} allowed - Allowed values
 * @param {string} label - Field name for error messages
 * @throws {Error} If value is not in allowed list
 */
export function assertEnum(val, allowed, label) {
  if (!allowed.includes(val)) {
    throw new Error(`${label} must be one of: ${allowed.join(', ')}`);
  }
}

/**
 * Sanitize and validate note text to prevent PII leakage
 * @param {string} [input] - Note text to sanitize
 * @returns {string} Sanitized note text
 * @throws {Error} If note contains sensitive patterns
 */
export function sanitizeNote(input) {
  if (!input) return '';
  
  const text = input.trim();
  if (!text) return '';
  
  // Check for sensitive patterns
  for (const pattern of sensitivePatterns) {
    if (pattern.test(text)) {
      throw new Error('Notes cannot include health information, phone numbers, addresses, or other personal identifiers');
    }
  }
  
  // Limit length and sanitize HTML
  return text.slice(0, 120)
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Validate an attendance record for cloud safety
 * @param {object} record - The attendance record to validate
 * @returns {object} The validated record
 * @throws {Error} If validation fails
 */
export function validateAttendancePayload(record) {
  // Required fields
  if (!record.student_id || !record.class_id || !record.date) {
    throw new Error('student_id, class_id, and date are required for attendance records');
  }
  
  // Validate status and session
  assertEnum(record.status, STATUS, 'status');
  assertEnum(record.session, SESSIONS, 'session');
  
  // Sanitize notes
  if (record.notes) {
    record.notes = sanitizeNote(record.notes);
  }
  
  return record;
}
