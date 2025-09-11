// validators.js
// Validation functions to prevent PII data leakage

/**
 * Regular expressions to identify potential PII
 */
const PII_PATTERNS = {
  EMAIL: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/,
  PHONE: /\b(\+\d{1,2}\s?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/,
  ADDRESS: /\b\d+\s+[\w\s]+(?:street|st|avenue|ave|road|rd|highway|hwy|square|sq|trail|trl|drive|dr|court|ct|parkway|pkwy|circle|cir|boulevard|blvd)\b/i,
  SSN: /\b\d{3}[-]?\d{2}[-]?\d{4}\b/,
  DOB: /\b(0?[1-9]|1[0-2])[\/\-](0?[1-9]|[12]\d|3[01])[\/\-](19|20)?\d{2}\b/,
  FULL_NAME: /\b([A-Z][a-z]+)\s+([A-Z][a-z]+)\b/,
  CC_NUM: /\b(?:\d[ -]*?){13,16}\b/
};

/**
 * Checks if text contains potential PII
 * @param {string} text - The text to check for PII
 * @returns {boolean} True if potential PII found, false otherwise
 */
export const containsPII = (text) => {
  if (!text || typeof text !== 'string') return false;
  
  // Check each PII pattern
  return Object.values(PII_PATTERNS).some(pattern => pattern.test(text));
};

/**
 * Sanitizes a note to remove/redact potential PII
 * @param {string} note - The text to sanitize
 * @returns {string} Sanitized text with PII replaced by [REDACTED]
 */
export const sanitizeNote = (note) => {
  if (!note || typeof note !== 'string') return note;
  
  let sanitized = note;
  
  // Replace each type of PII with [REDACTED]
  Object.entries(PII_PATTERNS).forEach(([type, pattern]) => {
    sanitized = sanitized.replace(pattern, `[${type} REDACTED]`);
  });
  
  return sanitized;
};

/**
 * Validates an attendance record to ensure no PII is in notes field
 * @param {Object} record - The attendance record to validate
 * @returns {Object} Validated record with sanitized notes
 */
export const validateAttendanceRecord = (record) => {
  if (!record) return record;
  
  return {
    ...record,
    notes: record.notes ? sanitizeNote(record.notes) : ''
  };
};

/**
 * Splits a student object into PII and non-PII components
 * @param {Object} student - The student object to split
 * @returns {Object} Object with { core: {non-PII data}, pii: {PII data} }
 */
export const splitStudentData = (student) => {
  if (!student) return { core: null, pii: null };
  
  // Non-PII core data (safe for cloud storage)
  const core = {
    id: student.id,
    studentId: student.studentId, // Student ID is considered non-PII identifier
    grade: student.grade,
    gender: student.gender
  };
  
  // PII data (for local encrypted storage only)
  const pii = {
    name: student.name,
    // Add other PII fields here as needed:
    // dateOfBirth: student.dateOfBirth,
    // address: student.address,
    // parentContact: student.parentContact,
    // etc.
  };
  
  return { core, pii };
};

/**
 * Validates a complete student object to ensure it can be properly split
 * @param {Object} student - The student object to validate
 * @returns {boolean} True if valid, false otherwise
 */
export const validateStudentObject = (student) => {
  // Required fields for both PII and non-PII data
  if (!student || !student.id || !student.studentId || !student.name || !student.grade) {
    return false;
  }
  
  return true;
};

/**
 * Validates an attendance payload before submission
 * @param {Object} payload - The attendance data payload
 * @returns {Object} Validation result { isValid, errors, sanitizedPayload }
 */
export const validateAttendancePayload = (payload) => {
  const errors = [];
  
  // Check required fields
  if (!payload) {
    errors.push('Missing payload');
    return { isValid: false, errors, sanitizedPayload: null };
  }
  
  if (!payload.studentId) {
    errors.push('Missing studentId');
  }
  
  if (!payload.date) {
    errors.push('Missing date');
  }
  
  if (!payload.status || !['present', 'absent', 'late', 'excused'].includes(payload.status)) {
    errors.push('Invalid status value');
  }
  
  // Create sanitized copy with PII removed from notes
  const sanitizedPayload = {
    ...payload,
    notes: payload.notes ? sanitizeNote(payload.notes) : ''
  };
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitizedPayload
  };
};

export default {
  containsPII,
  sanitizeNote,
  validateAttendanceRecord,
  splitStudentData,
  validateStudentObject,
  validateAttendancePayload
};
