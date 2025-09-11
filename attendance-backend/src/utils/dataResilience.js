const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');
const { EventEmitter } = require('events');

/**
 * Data resilience system with automatic recovery and consistency checks
 */
class DataResilience extends EventEmitter {
    constructor(options = {}) {
        super();
        this.options = {
            backupInterval: 3600000, // 1 hour
            maxBackups: 24, // Keep 24 backups
            checksumAlgorithm: 'sha256',
            consistencyCheckInterval: 300000, // 5 minutes
            recoveryAttempts: 3,
            backupPath: path.join(process.cwd(), 'backups'),
            ...options
        };

        this.dataStore = new Map();
        this.checksums = new Map();
        this.backupSchedule = null;
        this.consistencySchedule = null;
    }

    /**
     * Initialize the resilience system
     */
    async initialize() {
        await fs.mkdir(this.options.backupPath, { recursive: true });
        this.startBackupSchedule();
        this.startConsistencyChecks();
    }

    /**
     * Store data with checksum
     * @param {string} key - Data key
     * @param {*} data - Data to store
     */
    async store(key, data) {
        const serialized = JSON.stringify(data);
        const checksum = this.calculateChecksum(serialized);

        this.dataStore.set(key, serialized);
        this.checksums.set(key, checksum);

        await this.verifyDataIntegrity(key);
    }

    /**
     * Retrieve data with integrity check
     * @param {string} key - Data key
     * @returns {*} Retrieved data
     */
    async retrieve(key) {
        const serialized = this.dataStore.get(key);
        if (!serialized) {
            throw new Error(`Data not found for key: ${key}`);
        }

        // Verify integrity
        const storedChecksum = this.checksums.get(key);
        const currentChecksum = this.calculateChecksum(serialized);

        if (currentChecksum !== storedChecksum) {
            // Attempt recovery
            const recovered = await this.recoverData(key);
            if (!recovered) {
                throw new Error(`Data integrity check failed for key: ${key}`);
            }
            return JSON.parse(this.dataStore.get(key));
        }

        return JSON.parse(serialized);
    }

    /**
     * Calculate checksum for data
     * @param {string} data - Data to checksum
     * @returns {string} Checksum
     */
    calculateChecksum(data) {
        return crypto
            .createHash(this.options.checksumAlgorithm)
            .update(data)
            .digest('hex');
    }

    /**
     * Verify data integrity
     * @param {string} key - Data key
     * @returns {boolean} True if data is valid
     */
    async verifyDataIntegrity(key) {
        const serialized = this.dataStore.get(key);
        if (!serialized) {
            return false;
        }

        const storedChecksum = this.checksums.get(key);
        const currentChecksum = this.calculateChecksum(serialized);

        return storedChecksum === currentChecksum;
    }

    /**
     * Create data backup
     * @returns {string} Backup file path
     */
    async createBackup() {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupFile = path.join(this.options.backupPath, `backup-${timestamp}.json`);

        const backup = {
            data: Object.fromEntries(this.dataStore),
            checksums: Object.fromEntries(this.checksums),
            timestamp
        };

        await fs.writeFile(backupFile, JSON.stringify(backup), 'utf8');

        // Cleanup old backups
        await this.cleanupOldBackups();

        return backupFile;
    }

    /**
     * Restore from backup
     * @param {string} [timestamp] - Specific backup timestamp to restore
     * @returns {boolean} True if restore successful
     */
    async restoreFromBackup(timestamp = null) {
        const backups = await this.listBackups();
        if (backups.length === 0) {
            throw new Error('No backups available');
        }

        const backupFile = timestamp
            ? backups.find(b => b.includes(timestamp))
            : backups[backups.length - 1];

        if (!backupFile) {
            throw new Error(`No backup found for timestamp: ${timestamp}`);
        }

        const backup = JSON.parse(
            await fs.readFile(path.join(this.options.backupPath, backupFile), 'utf8')
        );

        // Verify backup integrity
        for (const [key, data] of Object.entries(backup.data)) {
            const checksum = this.calculateChecksum(data);
            if (checksum !== backup.checksums[key]) {
                throw new Error(`Backup integrity check failed for key: ${key}`);
            }
        }

        // Restore data
        this.dataStore = new Map(Object.entries(backup.data));
        this.checksums = new Map(Object.entries(backup.checksums));

        return true;
    }

    /**
     * List available backups
     * @returns {string[]} List of backup files
     */
    async listBackups() {
        const files = await fs.readdir(this.options.backupPath);
        return files.filter(f => f.startsWith('backup-')).sort();
    }

    /**
     * Cleanup old backups
     */
    async cleanupOldBackups() {
        const backups = await this.listBackups();
        if (backups.length > this.options.maxBackups) {
            const toDelete = backups.slice(0, backups.length - this.options.maxBackups);
            await Promise.all(
                toDelete.map(file =>
                    fs.unlink(path.join(this.options.backupPath, file))
                )
            );
        }
    }

    /**
     * Start backup schedule
     */
    startBackupSchedule() {
        this.stopBackupSchedule();
        this.backupSchedule = setInterval(
            () => this.createBackup().catch(console.error),
            this.options.backupInterval
        );
    }

    /**
     * Stop backup schedule
     */
    stopBackupSchedule() {
        if (this.backupSchedule) {
            clearInterval(this.backupSchedule);
            this.backupSchedule = null;
        }
    }

    /**
     * Start consistency check schedule
     */
    startConsistencyChecks() {
        this.stopConsistencyChecks();
        this.consistencySchedule = setInterval(
            () => this.runConsistencyChecks().catch(console.error),
            this.options.consistencyCheckInterval
        );
    }

    /**
     * Stop consistency check schedule
     */
    stopConsistencyChecks() {
        if (this.consistencySchedule) {
            clearInterval(this.consistencySchedule);
            this.consistencySchedule = null;
        }
    }

    /**
     * Run consistency checks on all data
     */
    async runConsistencyChecks() {
        const issues = [];
        for (const key of this.dataStore.keys()) {
            if (!await this.verifyDataIntegrity(key)) {
                issues.push(key);
                // Attempt recovery
                await this.recoverData(key);
            }
        }

        if (issues.length > 0) {
            this.emit('consistencyIssues', issues);
        }

        return issues.length === 0;
    }

    /**
     * Recover corrupted data
     * @param {string} key - Data key
     * @returns {boolean} True if recovery successful
     */
    async recoverData(key) {
        for (let attempt = 0; attempt < this.options.recoveryAttempts; attempt++) {
            try {
                // Attempt to restore from most recent backup
                await this.restoreFromBackup();
                
                // Verify recovered data
                if (await this.verifyDataIntegrity(key)) {
                    this.emit('dataRecovered', { key, attempt });
                    return true;
                }
            } catch (error) {
                console.error(`Recovery attempt ${attempt + 1} failed:`, error);
            }
        }

        this.emit('recoveryFailed', { key });
        return false;
    }

    /**
     * Get statistics about the data store
     * @returns {Object} Statistics
     */
    getStats() {
        return {
            totalEntries: this.dataStore.size,
            totalSize: Array.from(this.dataStore.values())
                .reduce((size, data) => size + data.length, 0),
            lastBackup: this.lastBackupTime,
            lastConsistencyCheck: this.lastConsistencyCheck,
            backupCount: this.backupCount
        };
    }

    /**
     * Cleanup and stop all background tasks
     */
    async cleanup() {
        this.stopBackupSchedule();
        this.stopConsistencyChecks();
        this.dataStore.clear();
        this.checksums.clear();
    }
}

module.exports = new DataResilience();