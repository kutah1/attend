/**
 * Circuit Breaker implementation for API resilience
 * Prevents cascading failures by failing fast when a service is having issues
 */
class CircuitBreaker {
  constructor(options = {}) {
    this.failureThreshold = options.failureThreshold || 5;
    this.resetTimeout = options.resetTimeout || 30000; // 30 seconds
    this.monitorInterval = options.monitorInterval || 5000; // 5 seconds
    
    this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
    this.failures = 0;
    this.lastFailureTime = null;
    this.successStreak = 0;
    
    this.monitors = new Map();
    this.stats = {
      totalCalls: 0,
      successfulCalls: 0,
      failedCalls: 0,
      circuitBreaks: 0,
      lastError: null
    };
  }

  /**
   * Execute function with circuit breaker protection
   */
  async execute(key, fn) {
    this.stats.totalCalls++;

    // Check circuit state
    if (this.isOpen(key)) {
      const error = new Error('Circuit breaker is open');
      error.code = 'CIRCUIT_OPEN';
      error.nextRetry = this.getNextRetryTime(key);
      throw error;
    }

    try {
      const result = await fn();
      this.recordSuccess(key);
      this.stats.successfulCalls++;
      return result;

    } catch (error) {
      this.recordFailure(key, error);
      this.stats.failedCalls++;
      this.stats.lastError = {
        message: error.message,
        code: error.code,
        timestamp: new Date()
      };
      throw error;
    }
  }

  /**
   * Record successful operation
   */
  recordSuccess(key) {
    const monitor = this.getMonitor(key);
    monitor.failures = 0;
    monitor.successStreak++;
    monitor.lastSuccess = Date.now();

    if (monitor.state === 'HALF_OPEN' && monitor.successStreak >= 3) {
      this.closeCircuit(key);
    }
  }

  /**
   * Record failed operation
   */
  recordFailure(key, error) {
    const monitor = this.getMonitor(key);
    monitor.failures++;
    monitor.successStreak = 0;
    monitor.lastFailure = Date.now();
    monitor.lastError = error;

    if (monitor.failures >= this.failureThreshold) {
      this.openCircuit(key);
    }
  }

  /**
   * Open circuit for a specific key
   */
  openCircuit(key) {
    const monitor = this.getMonitor(key);
    monitor.state = 'OPEN';
    monitor.openedAt = Date.now();
    this.stats.circuitBreaks++;

    // Schedule half-open state
    setTimeout(() => {
      if (monitor.state === 'OPEN') {
        monitor.state = 'HALF_OPEN';
        monitor.successStreak = 0;
      }
    }, this.resetTimeout);
  }

  /**
   * Close circuit for a specific key
   */
  closeCircuit(key) {
    const monitor = this.getMonitor(key);
    monitor.state = 'CLOSED';
    monitor.failures = 0;
    monitor.successStreak = 0;
  }

  /**
   * Check if circuit is open
   */
  isOpen(key) {
    const monitor = this.getMonitor(key);
    return monitor.state === 'OPEN' || 
           (monitor.state === 'HALF_OPEN' && monitor.successStreak === 0);
  }

  /**
   * Get monitor for specific key
   */
  getMonitor(key) {
    if (!this.monitors.has(key)) {
      this.monitors.set(key, {
        state: 'CLOSED',
        failures: 0,
        successStreak: 0,
        lastSuccess: null,
        lastFailure: null,
        openedAt: null,
        lastError: null
      });
    }
    return this.monitors.get(key);
  }

  /**
   * Get next retry time for an open circuit
   */
  getNextRetryTime(key) {
    const monitor = this.getMonitor(key);
    if (monitor.state === 'OPEN' && monitor.openedAt) {
      return monitor.openedAt + this.resetTimeout;
    }
    return null;
  }

  /**
   * Get circuit status
   */
  getStatus(key) {
    const monitor = this.getMonitor(key);
    return {
      state: monitor.state,
      failures: monitor.failures,
      successStreak: monitor.successStreak,
      lastSuccess: monitor.lastSuccess,
      lastFailure: monitor.lastFailure,
      lastError: monitor.lastError,
      nextRetry: this.getNextRetryTime(key)
    };
  }

  /**
   * Get all circuit statistics
   */
  getStats() {
    const monitorStats = {};
    for (const [key, monitor] of this.monitors.entries()) {
      monitorStats[key] = this.getStatus(key);
    }

    return {
      ...this.stats,
      monitors: monitorStats
    };
  }

  /**
   * Reset circuit breaker state
   */
  reset(key) {
    if (key) {
      this.monitors.delete(key);
    } else {
      this.monitors.clear();
      this.stats = {
        totalCalls: 0,
        successfulCalls: 0,
        failedCalls: 0,
        circuitBreaks: 0,
        lastError: null
      };
    }
  }
}

module.exports = CircuitBreaker;