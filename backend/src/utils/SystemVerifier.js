const { assert } = require('chai');
const ConnectionManager = require('../services/ConnectionManager');
const ConnectionMonitor = require('../monitoring/ConnectionMonitor');
const TransactionManager = require('../services/TransactionManager');
const SystemErrorHandler = require('../utils/SystemErrorHandler');

/**
 * Test utility for verifying system edge cases and integration
 */
class SystemVerifier {
  constructor(config) {
    this.config = config;
    this.connectionManager = new ConnectionManager(config);
    this.monitor = new ConnectionMonitor(this.connectionManager);
    this.transactionManager = new TransactionManager(this.connectionManager, this.monitor);
    this.errorHandler = new SystemErrorHandler();
    this.errors = [];
    this.warnings = [];

    this.setupEventListeners();
  }

  /**
   * Set up event listeners
   */
  setupEventListeners() {
    this.monitor.on('error', (error) => {
      this.errors.push({ type: 'monitor', error });
    });

    this.monitor.on('warning', (warning) => {
      this.warnings.push({ type: 'monitor', warning });
    });

    this.errorHandler.on('circuitBroken', ({ category }) => {
      this.warnings.push({ 
        type: 'circuit-breaker', 
        message: `Circuit breaker activated for ${category}` 
      });
    });
  }

  /**
   * Verify connection state transitions
   */
  async verifyConnectionStates() {
    const results = {
      success: true,
      issues: []
    };

    try {
      // Test basic connection lifecycle
      const connection = await this.connectionManager.getConnection();
      assert(connection.isConnected, 'Connection should be connected');

      // Test connection release
      await this.connectionManager.cleanup();
      const states = this.monitor.getConnectionStates();
      assert(Object.keys(states).length === 0, 'All connections should be released');

    } catch (error) {
      results.success = false;
      results.issues.push({
        test: 'connectionStates',
        error: error.message
      });
    }

    return results;
  }

  /**
   * Verify transaction nesting
   */
  async verifyTransactionNesting() {
    const results = {
      success: true,
      issues: []
    };

    try {
      // Test nested transactions
      await this.transactionManager.withTransaction(async () => {
        await this.transactionManager.withTransaction(async () => {
          // Nested transaction
          assert(this.transactionManager.getTransactionDepth() === 2, 'Transaction depth should be 2');
        });
        assert(this.transactionManager.getTransactionDepth() === 1, 'Transaction depth should be 1');
      });
      assert(this.transactionManager.getTransactionDepth() === 0, 'Transaction depth should be 0');

    } catch (error) {
      results.success = false;
      results.issues.push({
        test: 'transactionNesting',
        error: error.message
      });
    }

    return results;
  }

  /**
   * Verify error recovery mechanisms
   */
  async verifyErrorRecovery() {
    const results = {
      success: true,
      issues: []
    };

    try {
      // Test connection error recovery
      const error = new Error('connection lost');
      const recovered = await this.errorHandler.handleError(error, {
        connectionManager: this.connectionManager
      });
      assert(recovered, 'Should recover from connection error');

      // Test transaction error recovery
      const txError = new Error('deadlock detected');
      const txRecovered = await this.errorHandler.handleError(txError, {
        queryRunner: await this.connectionManager.getConnection().createQueryRunner()
      });
      assert(txRecovered, 'Should recover from transaction error');

    } catch (error) {
      results.success = false;
      results.issues.push({
        test: 'errorRecovery',
        error: error.message
      });
    }

    return results;
  }

  /**
   * Verify resource cleanup
   */
  async verifyResourceCleanup() {
    const results = {
      success: true,
      issues: []
    };

    try {
      // Create multiple connections
      const connections = await Promise.all([
        this.connectionManager.getConnection('test1'),
        this.connectionManager.getConnection('test2')
      ]);

      // Verify all connections are tracked
      const states = this.monitor.getConnectionStates();
      assert(Object.keys(states).length === 2, 'Should track all connections');

      // Clean up
      await this.connectionManager.cleanup();
      
      // Verify cleanup
      const finalStates = this.monitor.getConnectionStates();
      assert(Object.keys(finalStates).length === 0, 'Should clean up all connections');

    } catch (error) {
      results.success = false;
      results.issues.push({
        test: 'resourceCleanup',
        error: error.message
      });
    }

    return results;
  }

  /**
   * Run all verifications
   */
  async verifyAll() {
    const results = {
      connectionStates: await this.verifyConnectionStates(),
      transactionNesting: await this.verifyTransactionNesting(),
      errorRecovery: await this.verifyErrorRecovery(),
      resourceCleanup: await this.verifyResourceCleanup(),
      errors: this.errors,
      warnings: this.warnings
    };

    // Cleanup after tests
    await this.cleanup();

    return results;
  }

  /**
   * Clean up resources
   */
  async cleanup() {
    await this.connectionManager.cleanup();
    this.monitor.cleanup();
    this.errorHandler.cleanup();
    this.errors = [];
    this.warnings = [];
  }
}

module.exports = SystemVerifier;