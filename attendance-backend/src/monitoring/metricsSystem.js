const EventEmitter = require('events');

/**
 * Comprehensive metrics and alerting system
 */
class MetricsSystem extends EventEmitter {
    constructor(options = {}) {
        super();
        this.options = {
            collectInterval: 10000, // 10 seconds
            retentionPeriod: 86400000, // 24 hours
            alertThresholds: {
                cpu: 80, // 80% CPU usage
                memory: 85, // 85% memory usage
                diskSpace: 90, // 90% disk usage
                errorRate: 5, // 5% error rate
                responseTime: 1000, // 1 second
                requestRate: 1000 // requests per second
            },
            ...options
        };

        this.metrics = {
            system: new Map(),
            application: new Map(),
            business: new Map()
        };

        this.alerts = [];
        this.alertRules = new Map();
        this.collectors = new Map();
        
        // Initialize default collectors
        this.initializeCollectors();
        
        // Start collection
        this.startCollection();
    }

    /**
     * Initialize metric collectors
     */
    initializeCollectors() {
        // System metrics
        this.addCollector('cpu', async () => {
            const usage = process.cpuUsage();
            return (usage.user + usage.system) / 1000000; // Convert to seconds
        });

        this.addCollector('memory', async () => {
            const used = process.memoryUsage();
            return {
                heapUsed: used.heapUsed,
                heapTotal: used.heapTotal,
                external: used.external,
                rss: used.rss
            };
        });

        // Application metrics
        this.addCollector('requests', async () => {
            return this.getRequestMetrics();
        });

        this.addCollector('errors', async () => {
            return this.getErrorMetrics();
        });

        // Add default alert rules
        this.addAlertRule('high_cpu', metrics => 
            metrics.system.get('cpu') > this.options.alertThresholds.cpu,
            'CPU usage is too high'
        );

        this.addAlertRule('high_memory', metrics => 
            (metrics.system.get('memory').heapUsed / metrics.system.get('memory').heapTotal) * 100 > this.options.alertThresholds.memory,
            'Memory usage is too high'
        );

        this.addAlertRule('high_error_rate', metrics => 
            metrics.application.get('errors').rate > this.options.alertThresholds.errorRate,
            'Error rate is too high'
        );
    }

    /**
     * Add a metric collector
     * @param {string} name - Collector name
     * @param {Function} collector - Collector function
     */
    addCollector(name, collector) {
        this.collectors.set(name, collector);
    }

    /**
     * Add an alert rule
     * @param {string} name - Rule name
     * @param {Function} condition - Alert condition
     * @param {string} message - Alert message
     */
    addAlertRule(name, condition, message) {
        this.alertRules.set(name, { condition, message });
    }

    /**
     * Start metric collection
     */
    startCollection() {
        setInterval(async () => {
            await this.collectMetrics();
            await this.checkAlerts();
            this.cleanupOldMetrics();
        }, this.options.collectInterval);
    }

    /**
     * Collect all metrics
     */
    async collectMetrics() {
        try {
            // Collect system metrics
            for (const [name, collector] of this.collectors) {
                const value = await collector();
                this.recordMetric('system', name, value);
            }

            // Record collection timestamp
            this.lastCollection = Date.now();

            // Emit metrics event
            this.emit('metrics_collected', this.getLatestMetrics());

        } catch (error) {
            this.emit('collection_error', error);
        }
    }

    /**
     * Record a metric value
     * @param {string} category - Metric category
     * @param {string} name - Metric name
     * @param {*} value - Metric value
     */
    recordMetric(category, name, value) {
        if (!this.metrics[category].has(name)) {
            this.metrics[category].set(name, []);
        }

        const metrics = this.metrics[category].get(name);
        metrics.push({
            timestamp: Date.now(),
            value
        });

        // Calculate derived metrics
        if (metrics.length > 1) {
            const previous = metrics[metrics.length - 2].value;
            const current = value;
            
            if (typeof current === 'number' && typeof previous === 'number') {
                const rate = (current - previous) / (this.options.collectInterval / 1000);
                this.recordMetric(category, `${name}_rate`, rate);
            }
        }
    }

    /**
     * Check alert conditions
     */
    async checkAlerts() {
        const currentMetrics = this.getLatestMetrics();

        for (const [name, rule] of this.alertRules) {
            try {
                if (rule.condition(currentMetrics)) {
                    this.raiseAlert({
                        name,
                        message: rule.message,
                        metrics: currentMetrics,
                        timestamp: Date.now()
                    });
                }
            } catch (error) {
                this.emit('alert_check_error', { rule: name, error });
            }
        }
    }

    /**
     * Raise an alert
     * @param {Object} alert - Alert details
     */
    raiseAlert(alert) {
        this.alerts.push(alert);
        this.emit('alert', alert);
    }

    /**
     * Get latest metrics
     * @returns {Object} Latest metrics
     */
    getLatestMetrics() {
        const latest = {};

        for (const [category, metrics] of Object.entries(this.metrics)) {
            latest[category] = new Map();
            for (const [name, values] of metrics) {
                if (values.length > 0) {
                    latest[category].set(name, values[values.length - 1].value);
                }
            }
        }

        return latest;
    }

    /**
     * Get historical metrics
     * @param {string} category - Metric category
     * @param {string} name - Metric name
     * @param {number} duration - Duration in milliseconds
     * @returns {Array} Historical metrics
     */
    getHistoricalMetrics(category, name, duration) {
        const metrics = this.metrics[category].get(name) || [];
        const cutoff = Date.now() - duration;
        return metrics.filter(m => m.timestamp >= cutoff);
    }

    /**
     * Clean up old metrics
     */
    cleanupOldMetrics() {
        const cutoff = Date.now() - this.options.retentionPeriod;

        for (const metrics of Object.values(this.metrics)) {
            for (const [name, values] of metrics) {
                const filtered = values.filter(m => m.timestamp >= cutoff);
                if (filtered.length === 0) {
                    metrics.delete(name);
                } else {
                    metrics.set(name, filtered);
                }
            }
        }

        // Clean up old alerts
        this.alerts = this.alerts.filter(alert => alert.timestamp >= cutoff);
    }

    /**
     * Get request metrics
     * @returns {Object} Request metrics
     */
    getRequestMetrics() {
        // Implement request metrics collection
        return {
            total: 0,
            success: 0,
            failed: 0,
            rate: 0
        };
    }

    /**
     * Get error metrics
     * @returns {Object} Error metrics
     */
    getErrorMetrics() {
        // Implement error metrics collection
        return {
            count: 0,
            rate: 0,
            types: {}
        };
    }

    /**
     * Get system health status
     * @returns {Object} System health
     */
    getHealthStatus() {
        const metrics = this.getLatestMetrics();
        const status = {
            healthy: true,
            components: {}
        };

        // Check CPU
        if (metrics.system.get('cpu') > this.options.alertThresholds.cpu) {
            status.components.cpu = 'unhealthy';
            status.healthy = false;
        } else {
            status.components.cpu = 'healthy';
        }

        // Check Memory
        const memory = metrics.system.get('memory');
        if (memory && (memory.heapUsed / memory.heapTotal) * 100 > this.options.alertThresholds.memory) {
            status.components.memory = 'unhealthy';
            status.healthy = false;
        } else {
            status.components.memory = 'healthy';
        }

        // Check Error Rate
        const errors = metrics.application.get('errors');
        if (errors && errors.rate > this.options.alertThresholds.errorRate) {
            status.components.errors = 'unhealthy';
            status.healthy = false;
        } else {
            status.components.errors = 'healthy';
        }

        return status;
    }
}

module.exports = new MetricsSystem();