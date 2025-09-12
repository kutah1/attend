const debug = require('debug')('attendance:transaction-manager');
const { EventEmitter } = require('events');
const { SystemError } = require('../utils/errors');

/**
 * Manages database transactions, providing support for true nested transactions
 * using savepoints. It ensures that operations are atomic and that connections
 * are managed correctly.
 */
class TransactionManager extends EventEmitter {
  constructor(connectionManager) {
    super();
    if (!connectionManager) {
        throw new SystemError('ConnectionManager is required.', 'TX_MANAGER_CONFIG_MISSING');
    }
    this.connectionManager = connectionManager;
    // Use a Map to store the state of each transaction, keyed by a unique ID.
    this.activeTransactions = new Map();
  }

  /**
   * Executes a given operation within a managed database transaction.
   * If called within an existing transaction, it creates a savepoint.
   * @param {Function} operation - The async function to execute. It receives the queryRunner.
   * @param {string} [connectionId='default'] - An identifier for the connection.
   * @returns {Promise<any>} The result of the operation.
   */
  async withTransaction(operation, connectionId = 'default') {
    let txState = this.activeTransactions.get(connectionId);
    const isNewTransaction = !txState;

    if (isNewTransaction) {
      const connection = await this.connectionManager.getConnection();
      const queryRunner = connection.createQueryRunner();
      await queryRunner.connect();
      await queryRunner.startTransaction();
      
      txState = {
        queryRunner,
        depth: 1,
        savepoints: [],
      };
      this.activeTransactions.set(connectionId, txState);
      debug(`Started new transaction (depth: ${txState.depth}) for connection: ${connectionId}`);
      this.emit('transactionStart', { connectionId });
    } else {
      txState.depth++;
      const savepointName = `savepoint_${txState.depth}`;
      await txState.queryRunner.manager.query(`SAVEPOINT ${savepointName}`);
      txState.savepoints.push(savepointName);
      debug(`Created savepoint '${savepointName}' (depth: ${txState.depth}) for connection: ${connectionId}`);
    }

    try {
      const result = await operation(txState.queryRunner);

      if (isNewTransaction) {
        await txState.queryRunner.commitTransaction();
        debug(`Committed transaction (depth: 1) for connection: ${connectionId}`);
        this.emit('transactionCommit', { connectionId });
      } else {
        const savepointName = txState.savepoints.pop();
        await txState.queryRunner.manager.query(`RELEASE SAVEPOINT ${savepointName}`);
        txState.depth--;
        debug(`Released savepoint '${savepointName}' (depth: ${txState.depth}) for connection: ${connectionId}`);
      }
      
      return result;
    } catch (error) {
      debug(`Error during transaction operation (depth: ${txState.depth}): ${error.message}`);
      this.emit('transactionError', { connectionId, error });

      if (isNewTransaction) {
        await txState.queryRunner.rollbackTransaction();
        debug(`Rolled back transaction (depth: 1) for connection: ${connectionId}`);
      } else {
        const savepointName = txState.savepoints.pop();
        await txState.queryRunner.manager.query(`ROLLBACK TO SAVEPOINT ${savepointName}`);
        txState.depth--;
        debug(`Rolled back to savepoint '${savepointName}' (depth: ${txState.depth}) for connection: ${connectionId}`);
      }
      
      // Re-throw the error to be handled by the caller
      throw new SystemError(`Transaction failed: ${error.message}`, 'TX_FAILED', { originalError: error });
    } finally {
      if (isNewTransaction) {
        await this.cleanup(connectionId);
      }
    }
  }

  /**
   * Cleans up the transaction resources for a given connection ID.
   * This is called automatically when the outermost transaction completes.
   * @param {string} connectionId - The identifier for the connection.
   */
  async cleanup(connectionId) {
    const txState = this.activeTransactions.get(connectionId);
    if (txState) {
      try {
        await txState.queryRunner.release();
        debug(`Released query runner for connection: ${connectionId}`);
        this.emit('connectionRelease', { connectionId });
      } catch (error) {
        debug(`Error releasing query runner for ${connectionId}: ${error.message}`);
      } finally {
        this.activeTransactions.delete(connectionId);
      }
    }
  }

  /**
   * Cleans up all active transactions. Useful for graceful shutdown.
   */
  async cleanupAll() {
    debug('Cleaning up all active transactions...');
    const cleanupPromises = Array.from(this.activeTransactions.keys()).map(id => this.cleanup(id));
    await Promise.all(cleanupPromises);
    debug('All transactions cleaned up.');
  }

  /**
   * Gets the current status of active transactions for diagnostics.
   * @returns {object} An object detailing the status of each active transaction.
   */
  getTransactionStatus() {
    const status = {};
    for (const [connectionId, txState] of this.activeTransactions.entries()) {
      status[connectionId] = {
        depth: txState.depth,
        savepoints: [...txState.savepoints],
        isQueryRunnerActive: txState.queryRunner.isReleased === false,
      };
    }
    return status;
  }
}

module.exports = TransactionManager;