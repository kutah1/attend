import { randomUUID } from 'crypto';

/**
 * Generate a new UUID for use in SQLite
 * Replaces Postgres gen_random_uuid()
 */
export const generateUUID = () => randomUUID();

/**
 * Get current timestamp in ISO format for SQLite storage
 * Replaces Postgres timestamptz
 */
export const getCurrentTimestamp = () => new Date().toISOString();

/**
 * Convert a date to SQLite timestamp format
 * @param {Date|string} date - Date to convert
 */
export const toSQLiteTimestamp = (date) => {
    if (!date) return null;
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toISOString();
};

/**
 * Parse a SQLite timestamp to a JavaScript Date
 * @param {string} timestamp - SQLite timestamp string
 */
export const fromSQLiteTimestamp = (timestamp) => {
    if (!timestamp) return null;
    return new Date(timestamp);
};

/**
 * Convert a JSON object to a string for SQLite storage
 * Replaces Postgres JSONB
 * @param {object} data - Data to stringify
 */
export const toSQLiteJSON = (data) => {
    if (!data) return null;
    return JSON.stringify(data);
};

/**
 * Parse a SQLite JSON string back to an object
 * @param {string} json - JSON string from SQLite
 */
export const fromSQLiteJSON = (json) => {
    if (!json) return null;
    try {
        return JSON.parse(json);
    } catch (e) {
        console.error('Error parsing JSON from SQLite:', e);
        return null;
    }
};