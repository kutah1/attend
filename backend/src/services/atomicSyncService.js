const crypto = require('crypto');
const EventEmitter = require('events');
const debug = require('debug')('attendance:atomic-sync');

class AtomicTransactionError extends Error {
    constructor(message, originalError = null, context = {}) {
        super(message);
        this.name = 'AtomicTransactionError';
        this.originalError = originalError;
        this.context = context;
    }
}

class AtomicTransaction extends EventEmitter {
    constructor(id) {
        super();
        this.id = id;
        this.operations = [];
        this.state = 'pending'; // pending, committing, committed, rolling_back, rolled_back
    }

    addOperation(name, operation, rollback) {
        if (this.state !== 'pending') {
            throw new AtomicTransactionError('Transaction is not in a pending state.');
        }
        this.operations.push({ name, operation, rollback });
    }

    async commit() {
        if (this.state !== 'pending') {
            throw new AtomicTransactionError(`Cannot commit transaction in state: ${this.state}`);
        }

        this.state = 'committing';
        debug(`[TX:${this.id}] Committing transaction...`);
        const executedOperations = [];

        for (const op of this.operations) {
            try {
                debug(`[TX:${this.id}] Executing operation: ${op.name}`);
                await op.operation();
                executedOperations.unshift(op); // Add to front for correct rollback order
            } catch (error) {
                debug(`[TX:${this.id}] Error during commit of '${op.name}':`, error);
                await this.rollback(executedOperations);
                throw new AtomicTransactionError(`Commit failed at operation '${op.name}'`, error);
            }
        }

        this.state = 'committed';
        this.emit('committed');
        debug(`[TX:${this.id}] Transaction committed successfully.`);
    }

    async rollback(opsToRollback) {
        if (this.state === 'rolled_back' || this.state === 'committed') {
            return;
        }

        this.state = 'rolling_back';
        debug(`[TX:${this.id}] Rolling back transaction...`);
        const rollbackErrors = [];

        for (const op of opsToRollback) {
            try {
                if (op.rollback) {
                    debug(`[TX:${this.id}] Executing rollback for: ${op.name}`);
                    await op.rollback();
                }
            } catch (error) {
                debug(`[TX:${this.id}] Error during rollback of '${op.name}':`, error);
                rollbackErrors.push({ name: op.name, error });
            }
        }

        this.state = 'rolled_back';
        this.emit('rolledBack', { errors: rollbackErrors });
        debug(`[TX:${this.id}] Transaction rolled back.`);

        if (rollbackErrors.length > 0) {
            throw new AtomicTransactionError('Rollback completed with errors.', null, { rollbackErrors });
        }
    }
}

class AtomicSyncService {
    constructor(options = {}) {
        this.options = {
            maxRetries: 3,
            retryDelay: 100, // Initial delay in ms
            maxRetryDelay: 2000, // Max delay
            ...options
        };
        this.transactions = new Map();
    }

    createTransaction() {
        const id = crypto.randomBytes(8).toString('hex');
        const transaction = new AtomicTransaction(id);
        this.transactions.set(id, transaction);

        const cleanup = () => this.transactions.delete(id);
        transaction.once('committed', cleanup);
        transaction.once('rolledBack', cleanup);

        debug(`Created new transaction: ${id}`);
        return transaction;
    }

    /**
     * Execute an operation with exponential backoff and jitter.
     */
    async executeWithRetry(operation, context = {}) {
        let lastError;

        for (let attempt = 0; attempt < this.options.maxRetries; attempt++) {
            try {
                return await operation();
            } catch (error) {
                lastError = error;
                debug(`Attempt ${attempt + 1} failed for ${context.name || 'operation'}:`, error);

                if (attempt < this.options.maxRetries - 1) {
                    const delay = Math.min(
                        this.options.retryDelay * Math.pow(2, attempt),
                        this.options.maxRetryDelay
                    );
                    const jitter = delay * 0.2 * Math.random();
                    const waitTime = delay + jitter;
                    
                    debug(`Retrying in ${waitTime.toFixed(0)}ms...`);
                    await new Promise(resolve => setTimeout(resolve, waitTime));
                }
            }
        }

        throw new Error(`Sync operation failed after ${this.options.maxRetries} attempts: ${lastError.message}`);
    }

    /**
     * A generic, configurable sync process.
     */
    async performSync({
        localDataProvider,
        remoteDataProvider,
        mergeStrategy,
        localSave,
        remoteSave,
        actorContext
    }) {
        const transaction = this.createTransaction();
        
        try {
            const localData = await localDataProvider();
            const remoteData = await remoteDataProvider();
            const localHash = this.calculateHash(localData);

            transaction.addOperation(
                'validate-local-data-consistency',
                async () => {
                    const currentLocalData = await localDataProvider();
                    if (this.calculateHash(currentLocalData) !== localHash) {
                        throw new Error('Local data changed during sync operation.');
                    }
                },
                () => {} // No rollback needed for validation
            );

            const { mergedData, conflicts } = await mergeStrategy(localData, remoteData);

            if (conflicts.length > 0 && this.auditLog) {
                this.auditLog.log({
                    action: 'SYNC_CONFLICT',
                    actorId: actorContext.id,
                    actorType: actorContext.type,
                    metadata: { conflicts },
                    severity: 'warning',
                });
            }

            transaction.addOperation(
                'save-merged-data-locally',
                () => localSave(mergedData),
                () => localSave(localData) // Rollback by saving original local data
            );

            transaction.addOperation(
                'save-merged-data-remotely',
                () => remoteSave(mergedData),
                () => remoteSave(remoteData) // Rollback by saving original remote data
            );

            await transaction.commit();
            return { success: true, data: mergedData };

        } catch (error) {
            debug(`Sync failed, transaction ${transaction.id} was rolled back:`, error);
            // The transaction already attempted a rollback on failure.
            // We re-throw the commit failure error.
            throw error;
        }
    }

    calculateHash(data) {
        if (data == null) return '';
        const hash = crypto.createHash('sha256');
        hash.update(JSON.stringify(data));
        return hash.digest('hex');
    }
}

module.exports = new AtomicSyncService();