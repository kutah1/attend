const { EventEmitter } = require('events');
const debug = require('debug')('attendance:connection-monitor');

const LONG_RUNNING_CONNECTION_THRESHOLD = process.env.LONG_RUNNING_CONNECTION_THRESHOLD || 30000; // 30 seconds

class ConnectionMonitorError extends Error {
    constructor(message, details) {
        super(message);
        this.name = 'ConnectionMonitorError';
        this.details = details;
    }
}

/**
 * Monitors and manages connection state transitions and interactions
 * between different system components.
 */
class ConnectionMonitor extends EventEmitter {
  constructor(connectionManager) {
    super();
    this.connectionManager = connectionManager;
    this.activeConnections = new Map();
    this.connectionStates = new Map();
    this.transactionStacks = new Map();
  }

  /**
   * Track a new connection
   */
  trackConnection(name, queryRunner) {
    const connectionId = `${name}-${Date.now()}`;
    this.activeConnections.set(connectionId, {
      name,
      queryRunner,
      startTime: Date.now(),
      transactionDepth: 0,
      lastOperation: null
    });

    this.connectionStates.set(connectionId, 'active');
    
    debug(`Connection tracked: ${connectionId}`);
    this.emit('connectionCreated', { connectionId, name });

    return connectionId;
  }

  /**
   * Track transaction start
   */
  trackTransactionStart(connectionId) {
    const connection = this.activeConnections.get(connectionId);
    if (!connection) {
      throw new ConnectionMonitorError(`Unknown connection: ${connectionId}`, { connectionId });
    }

    connection.transactionDepth++;
    
    // Track transaction stack
    if (!this.transactionStacks.has(connectionId)) {
      this.transactionStacks.set(connectionId, []);
    }
    // Storing just the stack string is more memory efficient
    this.transactionStacks.get(connectionId).push(new Error().stack);

    debug(`Transaction started on ${connectionId}, depth: ${connection.transactionDepth}`);
    this.emit('transactionStarted', { 
      connectionId, 
      depth: connection.transactionDepth 
    });
  }

  /**
   * Track transaction end
   */
  trackTransactionEnd(connectionId, status) {
    const connection = this.activeConnections.get(connectionId);
    if (!connection) {
        throw new ConnectionMonitorError(`Unknown connection: ${connectionId}`, { connectionId });
    }

    connection.transactionDepth--;
    
    // Remove transaction from stack
    const stack = this.transactionStacks.get(connectionId);
    if (stack && stack.length > 0) {
      stack.pop();
    }

    debug(`Transaction ${status} on ${connectionId}, depth: ${connection.transactionDepth}`);
    this.emit('transactionEnded', { 
      connectionId, 
      depth: connection.transactionDepth,
      status 
    });

    // Check for potential issues
    this.checkTransactionDepth(connectionId);
  }

  /**
   * Track operation on connection
   */
  trackOperation(connectionId, operation) {
    const connection = this.activeConnections.get(connectionId);
    if (!connection) {
        throw new ConnectionMonitorError(`Unknown connection: ${connectionId}`, { connectionId });
    }

    connection.lastOperation = {
      type: operation,
      timestamp: Date.now()
    };

    debug(`Operation ${operation} on ${connectionId}`);
    this.emit('operation', { connectionId, operation });
  }

  /**
   * Track connection release
   */
  trackConnectionRelease(connectionId) {
    const connection = this.activeConnections.get(connectionId);
    if (!connection) {
        throw new ConnectionMonitorError(`Unknown connection: ${connectionId}`, { connectionId });
    }

    // Check for incomplete transactions
    if (connection.transactionDepth !== 0) {
      const stack = this.transactionStacks.get(connectionId);
      const error = new ConnectionMonitorError(`Connection released with active transactions (depth: ${connection.transactionDepth})`, {
          connectionId,
          transactionStack: stack
      });
      this.emit('error', error);
    }

    this.activeConnections.delete(connectionId);
    this.connectionStates.delete(connectionId);
    this.transactionStacks.delete(connectionId);

    debug(`Connection released: ${connectionId}`);
    this.emit('connectionReleased', { connectionId });
  }

  /**
   * Check for potential transaction depth issues
   */
  checkTransactionDepth(connectionId) {
    const connection = this.activeConnections.get(connectionId);
    if (!connection) return;

    if (connection.transactionDepth < 0) {
      const error = new ConnectionMonitorError(`Invalid transaction depth: ${connection.transactionDepth}`, { connectionId });
      this.emit('error', error);
    }

    if (connection.transactionDepth > 5) {
      const warning = new ConnectionMonitorError(`High transaction depth detected: ${connection.transactionDepth}`, { connectionId });
      this.emit('warning', warning);
    }
  }

  /**
   * Get current connection states
   */
  getConnectionStates() {
    const states = {};
    for (const [connectionId, connection] of this.activeConnections) {
      states[connectionId] = {
        name: connection.name,
        transactionDepth: connection.transactionDepth,
        duration: Date.now() - connection.startTime,
        lastOperation: connection.lastOperation,
        state: this.connectionStates.get(connectionId)
      };
    }
    return states;
  }

  /**
   * Check for potential issues
   */
  checkForIssues() {
    const issues = [];

    // Check for long-running connections
    for (const [connectionId, connection] of this.activeConnections) {
      const duration = Date.now() - connection.startTime;
      if (duration > LONG_RUNNING_CONNECTION_THRESHOLD) {
        issues.push({
          type: 'long-running-connection',
          connectionId,
          duration,
          details: connection
        });
      }

      // Check for incomplete transactions
      if (connection.transactionDepth !== 0) {
        issues.push({
          type: 'incomplete-transaction',
          connectionId,
          depth: connection.transactionDepth,
          stack: this.transactionStacks.get(connectionId)
        });
      }
    }

    return issues;
  }

  /**
   * Clean up monitor state
   */
  cleanup() {
    this.activeConnections.clear();
    this.connectionStates.clear();
    this.transactionStacks.clear();
  }
}

module.exports = ConnectionMonitor;