const PrivacyEngine = require('../../privacy-engine/src/privacyEngine');
const path = require('path');
const debug = require('debug')('attendance:privacy-engine-manager');
const { Mutex } = require('async-mutex');

class PrivacyEngineManagerError extends Error {
    constructor(message, code, originalError = null) {
        super(message);
        this.name = 'PrivacyEngineManagerError';
        this.code = code;
        this.originalError = originalError;
    }
}

/**
 * Manages the lifecycle and state of the PrivacyEngine instance.
 * Ensures a single, properly managed instance is used throughout the application.
 */
class PrivacyEngineManager {
    constructor(config = {}) {
        const dataDir = config.dataDir || path.join(process.cwd(), 'data', 'privacy');
        this.engine = new PrivacyEngine(dataDir);
        this.isInitialized = false;
        this.currentPassword = null; // In-memory cache of the password for auto-locking
        this.mutex = new Mutex();
    }

    /**
     * Initialize the manager and the underlying Privacy Engine.
     */
    async initialize() {
        if (this.isInitialized) {
            debug('Privacy Engine Manager already initialized.');
            return;
        }
        await this.engine.initialize();
        this.isInitialized = true;
        debug(`Privacy Engine Manager initialized. Locked state: ${this.engine.isLocked}`);
    }

    /**
     * Get the singleton instance of the Privacy Engine.
     */
    getInstance() {
        if (!this.isInitialized) {
            throw new PrivacyEngineManagerError('PrivacyEngineManager has not been initialized.', 'NOT_INITIALIZED');
        }
        return this.engine;
    }

    /**
     * Perform an operation with a mutex to prevent race conditions on state changes.
     */
    async withLock(operation) {
        const release = await this.mutex.acquire();
        try {
            return await operation();
        } finally {
            release();
        }
    }

    /**
     * Unlock the privacy database.
     */
    async unlock(password) {
        return this.withLock(async () => {
            if (!this.engine.isLocked) {
                return { success: true, message: 'Database is already unlocked.' };
            }
            try {
                await this.engine.unlock(password);
                this.currentPassword = password; // Cache for emergency lock
                debug('Database unlocked successfully.');
                return { success: true, message: 'Database unlocked successfully.' };
            } catch (error) {
                debug('Failed to unlock database:', error);
                throw new PrivacyEngineManagerError(`Unlock failed: ${error.message}`, 'UNLOCK_FAILED', error);
            }
        });
    }

    /**
     * Lock the privacy database.
     */
    async lock() {
        return this.withLock(async () => {
            if (this.engine.isLocked) {
                return { success: true, message: 'Database is already locked.' };
            }
            try {
                await this.engine.lock();
                this.currentPassword = null; // Clear cached password
                debug('Database locked successfully.');
                return { success: true, message: 'Database locked successfully.' };
            } catch (error) {
                debug('Failed to lock database:', error);
                throw new PrivacyEngineManagerError(`Lock failed: ${error.message}`, 'LOCK_FAILED', error);
            }
        });
    }

    /**
     * Get the current status of the privacy database.
     */
    async getStatus() {
        if (!this.isInitialized) {
            await this.initialize();
        }
        return this.engine.getDbStatus();
    }

    /**
     * Perform the initial setup of the database.
     */
    async setupInitialDatabase(password) {
        return this.withLock(async () => {
            const status = await this.getStatus();
            if (status !== 'NEEDS_INITIAL_SETUP') {
                throw new PrivacyEngineManagerError('Database does not need initial setup.', 'INVALID_STATE');
            }
            await this.engine.initializeAndEncryptFirstDatabase(password);
            debug('Initial database created and encrypted.');
            return { success: true, message: 'Initial database created and encrypted successfully.' };
        });
    }

    /**
     * Migrate an unencrypted database to an encrypted one.
     */
    async migrateToEncrypted(password) {
        return this.withLock(async () => {
            const status = await this.getStatus();
            if (status !== 'NEEDS_MIGRATION') {
                throw new PrivacyEngineManagerError('Database does not need migration.', 'INVALID_STATE');
            }
            await this.engine.migrateToEncrypted(password);
            debug('Database migrated to encrypted format.');
            return { success: true, message: 'Database migrated to encrypted format successfully.' };
        });
    }

    /**
     * Perform an emergency lock.
     */
    async emergencyLock() {
        if (this.engine.isLocked) {
            debug('Emergency lock not needed (already locked).');
            return;
        }
        debug('Performing emergency lock...');
        try {
            // Use the lock method without arguments, as the engine now handles the password internally
            await this.lock();
            debug('Emergency lock completed.');
        } catch (error) {
            debug('Emergency lock failed:', error);
        }
    }
}

// Export a singleton instance
const manager = new PrivacyEngineManager();
module.exports = manager;
