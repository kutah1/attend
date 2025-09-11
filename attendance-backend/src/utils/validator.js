const { ValidationError } = require('./errors');

/**
 * Data validation utilities
 */
class Validator {
    /**
     * Validate required fields in an object
     * @param {Object} data - Object to validate
     * @param {string[]} requiredFields - List of required field names
     * @throws {ValidationError} If any required fields are missing
     */
    static validateRequired(data, requiredFields) {
        const missing = requiredFields.filter(field => !data[field]);
        if (missing.length > 0) {
            throw new ValidationError('Missing required fields', { fields: missing });
        }
    }

    /**
     * Validate data types of fields
     * @param {Object} data - Object to validate
     * @param {Object} schema - Schema defining expected types
     * @throws {ValidationError} If any fields have incorrect types
     */
    static validateTypes(data, schema) {
        const errors = [];
        for (const [field, expectedType] of Object.entries(schema)) {
            if (data[field] !== undefined) {
                const actualType = typeof data[field];
                if (actualType !== expectedType) {
                    errors.push({ field, expectedType, actualType });
                }
            }
        }
        if (errors.length > 0) {
            throw new ValidationError('Invalid data types', { errors });
        }
    }

    /**
     * Validate string length
     * @param {string} value - String to validate
     * @param {Object} options - Validation options
     * @param {number} options.min - Minimum length
     * @param {number} options.max - Maximum length
     * @throws {ValidationError} If string length is invalid
     */
    static validateLength(value, { min, max }) {
        if (typeof value !== 'string') {
            throw new ValidationError('Value must be a string');
        }
        if (min !== undefined && value.length < min) {
            throw new ValidationError(`Value must be at least ${min} characters`, { min, actual: value.length });
        }
        if (max !== undefined && value.length > max) {
            throw new ValidationError(`Value must be at most ${max} characters`, { max, actual: value.length });
        }
    }

    /**
     * Validate numeric range
     * @param {number} value - Number to validate
     * @param {Object} options - Validation options
     * @param {number} options.min - Minimum value
     * @param {number} options.max - Maximum value
     * @throws {ValidationError} If number is out of range
     */
    static validateRange(value, { min, max }) {
        if (typeof value !== 'number') {
            throw new ValidationError('Value must be a number');
        }
        if (min !== undefined && value < min) {
            throw new ValidationError(`Value must be at least ${min}`, { min, actual: value });
        }
        if (max !== undefined && value > max) {
            throw new ValidationError(`Value must be at most ${max}`, { max, actual: value });
        }
    }

    /**
     * Validate array contents
     * @param {Array} array - Array to validate
     * @param {Function} validator - Validation function for each item
     * @throws {ValidationError} If any items are invalid
     */
    static validateArray(array, validator) {
        if (!Array.isArray(array)) {
            throw new ValidationError('Value must be an array');
        }
        const errors = [];
        array.forEach((item, index) => {
            try {
                validator(item);
            } catch (error) {
                errors.push({ index, error: error.message });
            }
        });
        if (errors.length > 0) {
            throw new ValidationError('Invalid array items', { errors });
        }
    }

    /**
     * Validate email format
     * @param {string} email - Email to validate
     * @throws {ValidationError} If email format is invalid
     */
    static validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            throw new ValidationError('Invalid email format');
        }
    }

    /**
     * Validate date format and range
     * @param {string|Date} date - Date to validate
     * @param {Object} options - Validation options
     * @param {Date} options.min - Minimum date
     * @param {Date} options.max - Maximum date
     * @throws {ValidationError} If date is invalid
     */
    static validateDate(date, { min, max } = {}) {
        const dateObj = date instanceof Date ? date : new Date(date);
        if (isNaN(dateObj.getTime())) {
            throw new ValidationError('Invalid date format');
        }
        if (min && dateObj < min) {
            throw new ValidationError('Date is before minimum allowed', { min, actual: dateObj });
        }
        if (max && dateObj > max) {
            throw new ValidationError('Date is after maximum allowed', { max, actual: dateObj });
        }
    }

    /**
     * Validate using custom function
     * @param {*} value - Value to validate
     * @param {Function} validator - Custom validation function
     * @param {string} message - Error message if validation fails
     * @throws {ValidationError} If validation fails
     */
    static validateCustom(value, validator, message) {
        if (!validator(value)) {
            throw new ValidationError(message || 'Validation failed');
        }
    }
}

module.exports = Validator;