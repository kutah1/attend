const debug = require('debug')('attendance:error-handler');
const { EventEmitter } = require('events');

/**
 * System-wide error handler with error pattern detection
 * and automatic recovery mechanisms
 */
class SystemErrorHandler extends EventEmitter {
  constructor(options = {}) {
    super();
    this.errorPatterns = new Map();
    this.errorCounts = new Map();
    this.recoveryStrategies = new Map();
    this.circuitBreakers = new Map();
    this.options = {
      errorThreshold: options.errorThreshold || 5,
      timeWindow: options.timeWindow || 60000, // 1 minute
      recoveryTimeout: options.recoveryTimeout || 30000,
      ...options
    };

    this.initializeErrorPatterns();
    this.initializeRecoveryStrategies();
  }

  /**
   * Initialize known error patterns
   */
  initializeErrorPatterns() {
    // Connection errors
    this.addErrorPattern('CONN_BUSY', {
      pattern: /connection.*busy/i,
      category: 'connection',
      severity: 'warning'
    });

    this.addErrorPattern('CONN_LOST', {
      pattern: /connection.*lost|broken.pipe/i,
      category: 'connection',
      severity: 'error'
    });

    // Transaction errors
    this.addErrorPattern('TXN_DEADLOCK', {
      pattern: /deadlock|lock.*timeout/i,
      category: 'transaction',
      severity: 'error'
    });

    this.addErrorPattern('TXN_TIMEOUT', {
      pattern: /transaction.*timeout/i,
      category: 'transaction',
      severity: 'error'
    });

    // Resource errors
    this.addErrorPattern('RESOURCE_LIMIT', {
      pattern: /too.*many.*connections|out.*of.*memory/i,
      category: 'resource',
      severity: 'critical'
    });

    // Data integrity errors
    this.addErrorPattern('INTEGRITY_ERROR', {
      pattern: /integrity.*constraint|foreign.*key/i,
      category: 'data',
      severity: 'error'
    });
  }

  /**
   * Initialize recovery strategies
   */
  initializeRecoveryStrategies() {
    // Connection recovery
    this.addRecoveryStrategy('connection', async (context) => {
      const { connectionManager } = context;
      await connectionManager.cleanup();
      return connectionManager.getConnection();
    });

    // Transaction recovery
    this.addRecoveryStrategy('transaction', async (context) => {
      const { queryRunner } = context;
      try {
        await queryRunner.rollbackTransaction();
      } finally {
        await queryRunner.release();
      }
    });

    // Resource recovery
    this.addRecoveryStrategy('resource', async (context) => {
      const { connectionManager } = context;
      await connectionManager.cleanup();
      await this.sleep(5000); // Wait before retry
      return connectionManager.getConnection();
    });
  }

  /**
   * Add error pattern
   */
  addErrorPattern(name, { pattern, category, severity }) {
    this.errorPatterns.set(name, { pattern, category, severity });
  }

  /**
   * Add recovery strategy
   */
  addRecoveryStrategy(category, handler) {
    this.recoveryStrategies.set(category, handler);
  }

  /**
   * Handle system error
   */
  async handleError(error, context = {}) {
    debug('Handling error:', error);

    // Identify error pattern
    const pattern = this.identifyErrorPattern(error);
    if (!pattern) {
      debug('Unknown error pattern:', error);
      this.emit('unhandledError', error);
      return false;
    }

    // Update error counts
    this.updateErrorCount(pattern.name);

    // Check circuit breaker
    if (this.isCircuitBroken(pattern.category)) {
      debug('Circuit breaker active for category:', pattern.category);
      this.emit('circuitBreakerActive', { category: pattern.category, error });
      return false;
    }

    // Check if we need to break the circuit
    if (this.shouldBreakCircuit(pattern.category)) {
      this.breakCircuit(pattern.category);
      return false;
    }

    // Attempt recovery
    try {
      const strategy = this.recoveryStrategies.get(pattern.category);
      if (strategy) {
        debug('Attempting recovery for category:', pattern.category);
        await strategy(context);
        this.emit('recoverySuccess', { category: pattern.category, error });
        return true;
      }
    } catch (recoveryError) {
      debug('Recovery failed:', recoveryError);
      this.emit('recoveryFailed', { 
        category: pattern.category, 
        originalError: error,
        recoveryError 
      });
    }

    return false;
  }

  /**
   * Identify error pattern
   */
  identifyErrorPattern(error) {
    const errorMessage = error.message || error.toString();
    
    for (const [name, pattern] of this.errorPatterns) {
      if (pattern.pattern.test(errorMessage)) {
        return { name, ...pattern };
      }
    }
    
    return null;
  }

  /**
   * Update error count
   */
  updateErrorCount(patternName) {
    const now = Date.now();
    const timeWindow = this.options.timeWindow;
    
    if (!this.errorCounts.has(patternName)) {
      this.errorCounts.set(patternName, []);
    }

    const counts = this.errorCounts.get(patternName);
    counts.push(now);

    // Remove old errors outside time window
    while (counts.length > 0 && counts[0] < now - timeWindow) {
      counts.shift();
    }
  }

  /**
   * Check if circuit breaker is active
   */
  isCircuitBroken(category) {
    const breaker = this.circuitBreakers.get(category);
    if (!breaker) return false;

    if (breaker.until < Date.now()) {
      this.circuitBreakers.delete(category);
      return false;
    }

    return true;
  }

  /**
   * Check if circuit should be broken
   */
  shouldBreakCircuit(category) {
    let totalErrors = 0;
    const now = Date.now();
    const timeWindow = this.options.timeWindow;

    for (const [patternName, pattern] of this.errorPatterns) {
      if (pattern.category === category) {
        const counts = this.errorCounts.get(patternName) || [];
        totalErrors += counts.filter(time => time > now - timeWindow).length;
      }
    }

    return totalErrors >= this.options.errorThreshold;
  }

  /**
   * Break circuit for category
   */
  breakCircuit(category) {
    this.circuitBreakers.set(category, {
      until: Date.now() + this.options.recoveryTimeout
    });

    this.emit('circuitBroken', { 
      category,
      until: this.circuitBreakers.get(category).until
    });
  }

  /**
   * Reset circuit breaker
   */
  resetCircuitBreaker(category) {
    this.circuitBreakers.delete(category);
    this.emit('circuitReset', { category });
  }

  /**
   * Get current error statistics
   */
  getErrorStats() {
    const stats = {
      patterns: {},
      circuitBreakers: {},
      totalErrors: 0
    };

    for (const [name, counts] of this.errorCounts) {
      stats.patterns[name] = counts.length;
      stats.totalErrors += counts.length;
    }

    for (const [category, breaker] of this.circuitBreakers) {
      stats.circuitBreakers[category] = {
        active: this.isCircuitBroken(category),
        until: breaker.until
      };
    }

    return stats;
  }

  /**
   * Utility sleep function
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Clean up handler state
   */
  cleanup() {
    this.errorCounts.clear();
    this.circuitBreakers.clear();
  }
}

module.exports = SystemErrorHandler;