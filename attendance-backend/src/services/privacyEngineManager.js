const PrivacyEngine = require('../../privacy-engine/src/privacyEngine');
const path = require('path');

const dataDir = path.join(__dirname, '..', '..', 'data');

/**
 * This manager ensures that a single instance of the PrivacyEngine is used throughout the application,
 * and it manages the global lock state of the database.
 */
class PrivacyEngineManager {
    constructor() {
        this.engine = new PrivacyEngine(dataDir);
        this._isInitialized = false;
        this._isLocked = true; // Assume locked by default
        this.currentPassword = null; // Store password in memory for auto-locking
        this._isBusy = false; // Race condition prevention flag
    }

    async initialize() {
        if (this._isInitialized) {
            return;
        }
        await this.engine.initialize();
        this._isLocked = this.engine.isLocked;
        this._isInitialized = true;
        console.log(`Privacy Engine initialized. Locked state: ${this._isLocked}`);
    }

    getInstance() {
        if (!this._isInitialized) {
            throw new Error('PrivacyEngineManager has not been initialized.');
        }
        return this.engine;
    }

    isLocked() {
        return this._isLocked;
    }

    async unlock(password) {
        if (this._isBusy) return { success: false, error: 'System is busy. Please try again.' };
        this._isBusy = true;

        if (!this._isLocked) {
            this._isBusy = false;
            return { success: true, message: 'Database is already unlocked.' };
        }
        try {
            await this.engine.unlock(password);
            this._isLocked = false;
            this.currentPassword = password; // Cache the password
            return { success: true, message: 'Database unlocked successfully.' };
        } catch (error) {
            return { success: false, error: error.message };
        } finally {
            this._isBusy = false;
        }
    }

    async lock(password) {
        if (this._isBusy) return { success: false, error: 'System is busy. Please try again.' };
        this._isBusy = true;

        if (this._isLocked) {
            this._isBusy = false;
            return { success: true, message: 'Database is already locked.' };
        }
        try {
            // Before locking, we need to ensure the DB is connected if it was in-memory
            if (!this.engine.db) {
                throw new Error("Cannot lock an unconnected database.");
            }
            await this.engine.lock(password);
            this._isLocked = true;
            this.currentPassword = null; // Clear the cached password
            return { success: true, message: 'Database locked successfully.' };
        } catch (error) {
            return { success: false, error: error.message };
        } finally {
            this._isBusy = false;
        }
    }
    
    async getStatus() {
        if (!this._isInitialized) {
            await this.initialize();
        }

        const unencryptedDbExists = await this.engine.fs.pathExists(this.engine.dbPath);
        const encryptedDbExists = await this.engine.fs.pathExists(this.engine.encryptedDbPath);

        if (!unencryptedDbExists && !encryptedDbExists) {
            return 'NEEDS_INITIAL_SETUP';
        }
        if (unencryptedDbExists && !encryptedDbExists) {
            return 'NEEDS_MIGRATION';
        }
        if (!this._isLocked) {
            return 'UNLOCKED';
        }
        return 'LOCKED';
    }

    async setupInitialDatabase(password) {
        if (this._isBusy) return { success: false, error: 'System is busy. Please try again.' };
        this._isBusy = true;

        const status = await this.getStatus();
        if (status !== 'NEEDS_INITIAL_SETUP') {
            this._isBusy = false;
            return { success: false, error: 'Database does not need initial setup.' };
        }
        try {
            await this.engine.initializeAndEncryptFirstDatabase(password);
            this._isLocked = true;
            return { success: true, message: 'Initial database created and encrypted successfully.' };
        } catch (error) {
            return { success: false, error: error.message };
        } finally {
            this._isBusy = false;
        }
    }

    async migrateToEncrypted(password) {
        if (this._isBusy) return { success: false, error: 'System is busy. Please try again.' };
        this._isBusy = true;

        const status = await this.getStatus();
        if (status !== 'NEEDS_MIGRATION') {
            this._isBusy = false;
            return { success: false, error: 'Database does not need migration.' };
        }
        try {
            await this.engine.migrateToEncrypted(password);
            this._isLocked = true;
            return { success: true, message: 'Database migrated to encrypted format successfully.' };
        } catch (error) {
            return { success: false, error: error.message };
        } finally {
            this._isBusy = false;
        }
    }

    async emergencyLock() {
        if (this._isLocked || !this.currentPassword) {
            console.log('Emergency lock not needed or not possible (no password cached).');
            return;
        }
        console.log('Performing emergency lock...');
        await this.lock(this.currentPassword);
        console.log('Emergency lock completed.');
    }
}

// Export a singleton instance
const manager = new PrivacyEngineManager();
module.exports = manager;
