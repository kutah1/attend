const os = require('os');
const { promisify } = require('util');
const fs = require('fs').promises;
const path = require('path');

/**
 * Comprehensive health check system with probes and automatic recovery
 */
class HealthCheck {
    constructor(options = {}) {
        this.options = {
            checkInterval: 30000, // 30 seconds
            timeout: 5000, // 5 seconds
            memoryThreshold: 0.9, // 90% memory usage threshold
            cpuThreshold: 0.8, // 80% CPU usage threshold
            diskThreshold: 0.9, // 90% disk usage threshold
            ...options
        };

        this.status = {
            overall: 'healthy',
            components: new Map(),
            metrics: {},
            lastCheck: null
        };

        this.checks = new Map();
        this.recoveryActions = new Map();
        
        // Register default health checks
        this.registerSystemChecks();
    }

    /**
     * Register system-level health checks
     */
    registerSystemChecks() {
        // Memory check
        this.registerCheck('memory', async () => {
            const total = os.totalmem();
            const free = os.freemem();
            const used = total - free;
            const usedRatio = used / total;

            return {
                healthy: usedRatio < this.options.memoryThreshold,
                metrics: {
                    total,
                    free,
                    used,
                    usedRatio
                }
            };
        });

        // CPU check
        this.registerCheck('cpu', async () => {
            const cpus = os.cpus();
            const loadavg = os.loadavg();
            const usage = loadavg[0] / (cpus.length * 100);

            return {
                healthy: usage < this.options.cpuThreshold,
                metrics: {
                    cores: cpus.length,
                    loadavg,
                    usage
                }
            };
        });

        // Disk space check
        this.registerCheck('disk', async () => {
            const diskInfo = await this.checkDiskSpace();
            return {
                healthy: diskInfo.usedRatio < this.options.diskThreshold,
                metrics: diskInfo
            };
        });
    }

    /**
     * Register a new health check
     * @param {string} name - Check name
     * @param {Function} checkFn - Check function
     * @param {Function} recoveryFn - Recovery function
     */
    registerCheck(name, checkFn, recoveryFn = null) {
        this.checks.set(name, checkFn);
        if (recoveryFn) {
            this.recoveryActions.set(name, recoveryFn);
        }
    }

    /**
     * Run all registered health checks
     * @returns {Object} Health check results
     */
    async runChecks() {
        const results = {
            overall: 'healthy',
            components: {},
            metrics: {},
            timestamp: new Date().toISOString()
        };

        try {
            for (const [name, checkFn] of this.checks) {
                try {
                    const result = await Promise.race([
                        checkFn(),
                        this.timeout(this.options.timeout)
                    ]);

                    results.components[name] = {
                        status: result.healthy ? 'healthy' : 'unhealthy',
                        metrics: result.metrics
                    };

                    if (!result.healthy) {
                        results.overall = 'degraded';
                        await this.attemptRecovery(name);
                    }

                } catch (error) {
                    results.components[name] = {
                        status: 'critical',
                        error: error.message
                    };
                    results.overall = 'critical';
                }
            }

            this.status = results;
            this.status.lastCheck = Date.now();
            return results;

        } catch (error) {
            return {
                overall: 'critical',
                error: error.message,
                timestamp: new Date().toISOString()
            };
        }
    }

    /**
     * Attempt recovery for a failed component
     * @param {string} component - Component name
     */
    async attemptRecovery(component) {
        const recoveryFn = this.recoveryActions.get(component);
        if (recoveryFn) {
            try {
                await recoveryFn();
                // Re-run check to verify recovery
                const check = this.checks.get(component);
                const result = await check();
                return result.healthy;
            } catch (error) {
                console.error(`Recovery failed for ${component}:`, error);
                return false;
            }
        }
        return false;
    }

    /**
     * Check disk space usage
     * @returns {Promise<Object>} Disk space information
     */
    async checkDiskSpace() {
        const rootPath = path.parse(process.cwd()).root;
        const stats = await fs.statfs(rootPath);
        
        const total = stats.blocks * stats.bsize;
        const free = stats.bfree * stats.bsize;
        const used = total - free;
        const usedRatio = used / total;

        return {
            total,
            free,
            used,
            usedRatio,
            path: rootPath
        };
    }

    /**
     * Create a timeout promise
     * @param {number} ms - Timeout in milliseconds
     * @returns {Promise} Timeout promise
     */
    timeout(ms) {
        return new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Health check timeout')), ms)
        );
    }

    /**
     * Start periodic health checks
     */
    startMonitoring() {
        this.stopMonitoring(); // Ensure no duplicate intervals
        this.checkInterval = setInterval(
            () => this.runChecks().catch(console.error),
            this.options.checkInterval
        );
    }

    /**
     * Stop periodic health checks
     */
    stopMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
    }

    /**
     * Get current health status
     * @returns {Object} Current health status
     */
    getStatus() {
        return {
            ...this.status,
            uptime: process.uptime(),
            memoryUsage: process.memoryUsage(),
            cpuUsage: process.cpuUsage()
        };
    }

    /**
     * Register database health check
     * @param {Object} db - Database connection
     */
    registerDatabaseCheck(db) {
        this.registerCheck('database', async () => {
            try {
                await db.query('SELECT 1');
                return {
                    healthy: true,
                    metrics: {
                        connections: db.totalConnections,
                        active: db.activeConnections
                    }
                };
            } catch (error) {
                return {
                    healthy: false,
                    metrics: {
                        error: error.message
                    }
                };
            }
        });
    }

    /**
     * Register cache health check
     * @param {Object} cache - Cache instance
     */
    registerCacheCheck(cache) {
        this.registerCheck('cache', async () => {
            try {
                const testKey = '_health_check_';
                await cache.set(testKey, 1);
                await cache.get(testKey);
                await cache.del(testKey);
                
                return {
                    healthy: true,
                    metrics: {
                        size: cache.size,
                        hits: cache.hits,
                        misses: cache.misses
                    }
                };
            } catch (error) {
                return {
                    healthy: false,
                    metrics: {
                        error: error.message
                    }
                };
            }
        });
    }
}

module.exports = new HealthCheck();