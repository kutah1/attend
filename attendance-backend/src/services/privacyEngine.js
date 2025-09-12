const PrivacyEngine = require('../../../privacy-engine/src/privacyEngine');
const path = require('path');
const debug = require('debug')('attendance:privacy-engine-service');

class PrivacyEngineServiceError extends Error {
    constructor(message, originalError = null) {
        super(message);
        this.name = 'PrivacyEngineServiceError';
        this.originalError = originalError;
    }
}

class PrivacyEngineService {
    constructor(config = {}) {
        const dataDir = config.dataDir || path.join(process.cwd(), 'data', 'privacy');
        try {
            this.engine = new PrivacyEngine(dataDir);
        } catch (error) {
            debug('Failed to instantiate PrivacyEngine:', error);
            throw new PrivacyEngineServiceError('Failed to instantiate PrivacyEngine', error);
        }
        this.isInitialized = false;
    }

    /**
     * Initialize the Privacy Engine. Should be called once at application startup.
     */
    async initialize() {
        if (this.isInitialized) {
            debug('Privacy Engine already initialized.');
            return;
        }
        try {
            await this.engine.initialize();
            this.isInitialized = true;
            debug('✓ Privacy Engine initialized successfully.');
        } catch (error) {
            debug('Error initializing Privacy Engine:', error);
            throw new PrivacyEngineServiceError('Failed to initialize Privacy Engine', error);
        }
    }

    /**
     * Gracefully shut down the Privacy Engine connection.
     */
    async shutdown() {
        if (!this.isInitialized) {
            return;
        }
        try {
            await this.engine.closeDatabase();
            this.isInitialized = false;
            debug('Privacy Engine shut down successfully.');
        } catch (error) {
            debug('Error shutting down Privacy Engine:', error);
            // Log the error but don't throw, as shutdown should be a safe operation.
        }
    }

    /**
     * Check if the engine is initialized before executing a command.
     */
    ensureInitialized() {
        if (!this.isInitialized) {
            throw new PrivacyEngineServiceError('Privacy Engine is not initialized. Please call initialize() first.');
        }
    }

    /**
     * A wrapper to execute engine methods with initialization checks and error handling.
     * @param {string} methodName - The name of the method to call on the engine.
     * @param {Array} args - The arguments to pass to the method.
     * @returns {Promise<any>}
     */
    async _execute(methodName, ...args) {
        this.ensureInitialized();
        try {
            debug(`Executing PrivacyEngine method: ${methodName}`);
            return await this.engine[methodName](...args);
        } catch (error) {
            debug(`Error executing PrivacyEngine method '${methodName}':`, error);
            throw new PrivacyEngineServiceError(`An error occurred in the Privacy Engine while calling ${methodName}.`, error);
        }
    }

    /**
     * Get de-identified attendance records for a specific date.
     * @param {string} date - The date in 'YYYY-MM-DD' format.
     * @returns {Promise<Array>} A promise that resolves to an array of attendance records.
     */
    async getAttendanceByDate(date) {
        return this._execute('getAttendanceByDate', date);
    }

    /**
     * Get de-identified attendance records for a specific student.
     * @param {string} studentId - The unique identifier for the student.
     * @returns {Promise<Array>} A promise that resolves to the student's attendance records.
     */
    async getAttendanceByStudent(studentId) {
        return this._execute('getAttendanceByStudent', studentId);
    }

    /**
     * Get aggregated attendance statistics.
     * @returns {Promise<Object>} A promise that resolves to an object with attendance statistics.
     */
    async getAttendanceStats() {
        return this._execute('getAttendanceStats');
    }
}

// Export a singleton instance of the service
module.exports = new PrivacyEngineService();
