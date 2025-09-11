const crypto = require('crypto');
const { promisify } = require('util');
const EventEmitter = require('events');

class AtomicTransaction extends EventEmitter {
    constructor() {
        super();
        this.operations = [];
        this.rollbackOperations = [];
        this.committed = false;
        this.rolledBack = false;
    }

    /**
     * Add an operation to the transaction
     * @param {Function} operation - The operation to execute
     * @param {Function} rollback - The rollback operation
     */
    addOperation(operation, rollback) {
        if (this.committed || this.rolledBack) {
            throw new Error('Transaction already completed');
        }
        this.operations.push(operation);
        this.rollbackOperations.unshift(rollback);
    }

    /**
     * Commit all operations in the transaction
     */
    async commit() {
        if (this.committed || this.rolledBack) {
            throw new Error('Transaction already completed');
        }

        try {
            for (const operation of this.operations) {
                await operation();
            }
            this.committed = true;
            this.emit('committed');
        } catch (error) {
            await this.rollback();
            throw error;
        }
    }

    /**
     * Rollback all operations in the transaction
     */
    async rollback() {
        if (this.committed || this.rolledBack) {
            throw new Error('Transaction already completed');
        }

        try {
            for (const rollback of this.rollbackOperations) {
                await rollback();
            }
        } finally {
            this.rolledBack = true;
            this.emit('rolledBack');
        }
    }
}

class AtomicSyncService {
    constructor(options = {}) {
        this.options = {
            maxRetries: 3,
            retryDelay: 1000,
            ...options
        };
        this.transactions = new Map();
    }

    /**
     * Create a new transaction
     * @returns {AtomicTransaction} New transaction instance
     */
    createTransaction() {
        const transaction = new AtomicTransaction();
        const id = crypto.randomBytes(16).toString('hex');
        this.transactions.set(id, transaction);
        
        // Clean up transaction after completion
        transaction.once('committed', () => this.transactions.delete(id));
        transaction.once('rolledBack', () => this.transactions.delete(id));
        
        return transaction;
    }

    /**
     * Execute a sync operation with retries
     * @param {Function} operation - The sync operation to execute
     * @param {Object} context - Operation context for logging
     */
    async executeWithRetry(operation, context) {
        let lastError;
        
        for (let attempt = 1; attempt <= this.options.maxRetries; attempt++) {
            try {
                return await operation();
            } catch (error) {
                lastError = error;
                if (attempt < this.options.maxRetries) {
                    await this.delay(this.options.retryDelay * attempt);
                }
            }
        }
        
        throw new Error(`Sync operation failed after ${this.options.maxRetries} attempts: ${lastError.message}`);
    }

    /**
     * Delay execution
     * @param {number} ms - Milliseconds to delay
     */
    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Sync data atomically between local and remote
     * @param {Object} localData - Local data to sync
     * @param {Object} remoteData - Remote data to sync
     */
    async syncData(localData, remoteData) {
        const transaction = this.createTransaction();
        
        try {
            // Prepare data validation
            const localHash = this.calculateHash(localData);
            const remoteHash = this.calculateHash(remoteData);
            
            // Add validation operation
            transaction.addOperation(
                async () => {
                    if (this.calculateHash(localData) !== localHash) {
                        throw new Error('Local data changed during sync');
                    }
                },
                async () => {} // No rollback needed for validation
            );
            
            // Add merge operation
            const mergedData = await this.mergeData(localData, remoteData);
            transaction.addOperation(
                async () => {
                    await this.saveData(mergedData);
                },
                async () => {
                    await this.saveData(localData); // Restore original data
                }
            );
            
            // Add remote sync operation
            transaction.addOperation(
                async () => {
                    await this.pushToRemote(mergedData);
                },
                async () => {
                    await this.pushToRemote(remoteData); // Restore remote data
                }
            );
            
            // Commit transaction
            await transaction.commit();
            return mergedData;
            
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    /**
     * Calculate hash of data for integrity checks
     * @param {Object} data - Data to hash
     * @returns {string} Hash of data
     */
    calculateHash(data) {
        const hash = crypto.createHash('sha256');
        hash.update(JSON.stringify(data));
        return hash.digest('hex');
    }

    /**
     * Merge local and remote data
     * @param {Object} localData - Local data
     * @param {Object} remoteData - Remote data
     * @returns {Object} Merged data
     */
    async mergeData(localData, remoteData) {
        // Implement your merge strategy here
        // This is a simple example - replace with your actual merge logic
        return {
            ...remoteData,
            ...localData,
            lastSync: new Date().toISOString()
        };
    }

    /**
     * Save data to local storage
     * @param {Object} data - Data to save
     */
    async saveData(data) {
        // Implement your save logic here
        // This is where you would save to your local database
    }

    /**
     * Push data to remote storage
     * @param {Object} data - Data to push
     */
    async pushToRemote(data) {
        // Implement your remote sync logic here
        // This is where you would push to your remote database
    }
}

module.exports = new AtomicSyncService();