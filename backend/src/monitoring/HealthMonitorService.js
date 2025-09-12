const { EventEmitter } = require('events');
const debug = require('debug')('attendance:health-monitor');

const HEALTH_CHECK_INTERVAL = process.env.HEALTH_CHECK_INTERVAL || 30000;
const HEALTH_CHECK_TIMEOUT = process.env.HEALTH_CHECK_TIMEOUT || 10000;

/**
 * System health monitoring service
 */
class HealthMonitorService extends EventEmitter {
  constructor(privacyEngine, syncService, connectionManager) {
    super();
    this.privacyEngine = privacyEngine;
    this.syncService = syncService;
    this.connectionManager = connectionManager;
    this.healthChecks = new Map();
    this.status = 'initializing';
    this.lastCheck = null;
    this.monitoringInterval = null;
  }

  /**
   * Start health monitoring
   */
  start(interval = HEALTH_CHECK_INTERVAL) {
    // Register health checks
    this.registerHealthChecks();

    // Start monitoring
    if (this.monitoringInterval) {
        clearInterval(this.monitoringInterval);
    }
    this.monitoringInterval = setInterval(() => {
      this.runHealthChecks();
    }, interval);

    // Run initial check
    this.runHealthChecks();
    debug('Health monitoring started.');
  }

  /**
   * Register system health checks
   */
  registerHealthChecks() {
    // Privacy Engine health
    this.healthChecks.set('privacyEngine', async () => {
      const health = await this.privacyEngine.healthCheck();
      return {
        status: health.status === 'healthy' ? 'healthy' : 'unhealthy',
        details: health
      };
    });

    // Sync Service health
    this.healthChecks.set('syncService', async () => {
      const status = await this.syncService.getSyncStatus();
      // A busy sync service is not necessarily unhealthy, but it's worth noting.
      // If it's constantly busy, it might indicate a problem.
      const isHealthy = !status.error;
      const isBusy = status.isRunning || status.totalPending > 0;
      return {
        status: isHealthy ? (isBusy ? 'warning' : 'healthy') : 'unhealthy',
        details: status
      };
    });

    // Connection Pool health
    this.healthChecks.set('connectionPool', async () => {
      const stats = this.connectionManager.getPoolStats();
      const usagePercentage = (stats.activeConnections / stats.maxPoolSize) * 100;
      let status = 'healthy';
      if (usagePercentage > 90) {
          status = 'critical';
      } else if (usagePercentage > 75) {
          status = 'warning';
      }
      return {
        status,
        details: stats
      };
    });

    // Database health
    this.healthChecks.set('database', async () => {
        let connection;
        try {
            connection = await this.connectionManager.getConnection();
            const queryRunner = connection.createQueryRunner();
            await queryRunner.connect();
            
            try {
                await queryRunner.query('SELECT 1');
                return {
                    status: 'healthy',
                    details: {
                        connected: true,
                        lastError: null
                    }
                };
            } catch (error) {
                debug('Database query failed:', error);
                return {
                    status: 'unhealthy',
                    details: {
                        connected: true,
                        lastError: error.message
                    }
                };
            } finally {
                await queryRunner.release();
            }
        } catch (error) {
            debug('Database connection failed:', error);
            return {
                status: 'critical',
                details: {
                    connected: false,
                    lastError: error.message
                }
            };
        } finally {
            if (connection) {
                connection.release();
            }
        }
    });
  }

  /**
   * Run all health checks
   */
  async runHealthChecks() {
    const results = new Map();
    const timestamp = new Date();

    const checkPromises = [];
    for (const [name, check] of this.healthChecks) {
        const promise = (async () => {
            try {
                const timeoutPromise = new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Health check timed out')), HEALTH_CHECK_TIMEOUT)
                );
                
                const result = await Promise.race([check(), timeoutPromise]);
                results.set(name, result);

                // Emit individual health check results
                this.emit('healthCheck', {
                    component: name,
                    status: result.status,
                    timestamp,
                    details: result.details
                });
            } catch (error) {
                debug(`Health check for ${name} failed:`, error);
                results.set(name, {
                    status: 'error',
                    error: error.message
                });

                // Emit error event
                this.emit('healthCheckError', {
                    component: name,
                    error: error,
                    timestamp
                });
            }
        })();
        checkPromises.push(promise);
    }

    await Promise.all(checkPromises);

    // Update overall system status
    this.updateSystemStatus(results, timestamp);

    this.lastCheck = timestamp;
    debug('Health checks completed.');
    return results;
  }

  /**
   * Update overall system status
   */
  updateSystemStatus(results, timestamp) {
    let critical = false;
    let hasWarnings = false;
    let allHealthy = true;

    for (const [name, result] of results) {
      if (result.status === 'critical') {
        critical = true;
        break;
      } else if (result.status === 'warning') {
        hasWarnings = true;
        allHealthy = false;
      } else if (result.status !== 'healthy') {
        allHealthy = false;
      }
    }

    const previousStatus = this.status;
    if (critical) {
      this.status = 'critical';
    } else if (hasWarnings) {
      this.status = 'warning';
    } else if (allHealthy) {
      this.status = 'healthy';
    } else {
      this.status = 'degraded';
    }

    // Emit status change event
    if (previousStatus !== this.status) {
      this.emit('statusChange', {
        previousStatus,
        currentStatus: this.status,
        timestamp,
        details: Object.fromEntries(results)
      });
    }
  }

  /**
   * Get current system health
   */
  async getHealth() {
    const results = await this.runHealthChecks();
    return {
      status: this.status,
      timestamp: this.lastCheck,
      components: Object.fromEntries(results)
    };
  }

  /**
   * Stop health monitoring
   */
  stop() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }
}

module.exports = HealthMonitorService;