/**
 * In-memory caching system with LRU eviction
 */
class LRUCache {
    constructor(maxSize = 1000) {
        this.maxSize = maxSize;
        this.cache = new Map();
        this.lruList = new Map(); // timestamp -> key
        this.keyTimestamps = new Map(); // key -> timestamp
    }

    /**
     * Get a value from cache
     * @param {string} key - Cache key
     * @returns {*} Cached value or undefined
     */
    get(key) {
        if (!this.cache.has(key)) {
            return undefined;
        }

        // Update access time
        const oldTimestamp = this.keyTimestamps.get(key);
        const newTimestamp = Date.now();
        
        this.lruList.delete(oldTimestamp);
        this.lruList.set(newTimestamp, key);
        this.keyTimestamps.set(key, newTimestamp);

        return this.cache.get(key);
    }

    /**
     * Set a value in cache
     * @param {string} key - Cache key
     * @param {*} value - Value to cache
     * @param {number} ttl - Time to live in milliseconds
     */
    set(key, value, ttl = 0) {
        // Evict if needed
        while (this.cache.size >= this.maxSize) {
            const oldestTimestamp = Math.min(...this.lruList.keys());
            const oldestKey = this.lruList.get(oldestTimestamp);
            this.delete(oldestKey);
        }

        const timestamp = Date.now();
        this.cache.set(key, value);
        this.lruList.set(timestamp, key);
        this.keyTimestamps.set(key, timestamp);

        if (ttl > 0) {
            setTimeout(() => this.delete(key), ttl);
        }
    }

    /**
     * Delete a value from cache
     * @param {string} key - Cache key
     */
    delete(key) {
        const timestamp = this.keyTimestamps.get(key);
        this.cache.delete(key);
        this.lruList.delete(timestamp);
        this.keyTimestamps.delete(key);
    }

    /**
     * Clear all cached values
     */
    clear() {
        this.cache.clear();
        this.lruList.clear();
        this.keyTimestamps.clear();
    }
}

/**
 * Connection pool for database connections
 */
class ConnectionPool {
    constructor(options = {}) {
        this.options = {
            maxSize: 10,
            idleTimeout: 30000,
            ...options
        };
        this.connections = new Set();
        this.idle = new Set();
        this.waiting = [];
    }

    /**
     * Get a connection from the pool
     * @returns {Promise<Object>} Database connection
     */
    async getConnection() {
        if (this.idle.size > 0) {
            const conn = this.idle.values().next().value;
            this.idle.delete(conn);
            return conn;
        }

        if (this.connections.size < this.options.maxSize) {
            const conn = await this.createConnection();
            this.connections.add(conn);
            return conn;
        }

        return new Promise(resolve => {
            this.waiting.push(resolve);
        });
    }

    /**
     * Release a connection back to the pool
     * @param {Object} conn - Database connection
     */
    releaseConnection(conn) {
        if (this.waiting.length > 0) {
            const resolve = this.waiting.shift();
            resolve(conn);
        } else {
            this.idle.add(conn);
            setTimeout(() => {
                if (this.idle.has(conn)) {
                    this.idle.delete(conn);
                    this.connections.delete(conn);
                    conn.close();
                }
            }, this.options.idleTimeout);
        }
    }

    /**
     * Create a new database connection
     * @returns {Promise<Object>} New database connection
     */
    async createConnection() {
        // Implement actual database connection creation
        return {};
    }
}

/**
 * Query result cache
 */
class QueryCache {
    constructor() {
        this.cache = new LRUCache(1000);
    }

    /**
     * Get cached query result
     * @param {string} sql - SQL query
     * @param {Array} params - Query parameters
     * @returns {*} Cached result or undefined
     */
    get(sql, params) {
        const key = this.getCacheKey(sql, params);
        return this.cache.get(key);
    }

    /**
     * Cache query result
     * @param {string} sql - SQL query
     * @param {Array} params - Query parameters
     * @param {*} result - Query result
     * @param {number} ttl - Time to live in milliseconds
     */
    set(sql, params, result, ttl = 60000) {
        const key = this.getCacheKey(sql, params);
        this.cache.set(key, result, ttl);
    }

    /**
     * Generate cache key for query
     * @param {string} sql - SQL query
     * @param {Array} params - Query parameters
     * @returns {string} Cache key
     */
    getCacheKey(sql, params) {
        return `${sql}:${JSON.stringify(params)}`;
    }
}

/**
 * Performance monitoring
 */
class PerformanceMonitor {
    constructor() {
        this.metrics = new Map();
        this.thresholds = new Map();
    }

    /**
     * Start timing an operation
     * @param {string} operation - Operation name
     * @returns {number} Start time
     */
    startTimer(operation) {
        return process.hrtime();
    }

    /**
     * End timing an operation
     * @param {string} operation - Operation name
     * @param {Array} startTime - Start time from startTimer
     */
    endTimer(operation, startTime) {
        const diff = process.hrtime(startTime);
        const duration = diff[0] * 1e3 + diff[1] * 1e-6; // milliseconds

        if (!this.metrics.has(operation)) {
            this.metrics.set(operation, []);
        }
        this.metrics.get(operation).push(duration);

        // Check threshold
        if (this.thresholds.has(operation) && duration > this.thresholds.get(operation)) {
            console.warn(`Operation ${operation} exceeded threshold: ${duration}ms`);
        }
    }

    /**
     * Set performance threshold
     * @param {string} operation - Operation name
     * @param {number} threshold - Threshold in milliseconds
     */
    setThreshold(operation, threshold) {
        this.thresholds.set(operation, threshold);
    }

    /**
     * Get performance metrics
     * @param {string} operation - Operation name
     * @returns {Object} Performance metrics
     */
    getMetrics(operation) {
        if (!this.metrics.has(operation)) {
            return null;
        }

        const durations = this.metrics.get(operation);
        const count = durations.length;
        const avg = durations.reduce((a, b) => a + b, 0) / count;
        const max = Math.max(...durations);
        const min = Math.min(...durations);
        const p95 = this.percentile(durations, 95);

        return { count, avg, max, min, p95 };
    }

    /**
     * Calculate percentile
     * @param {Array} numbers - Array of numbers
     * @param {number} p - Percentile (0-100)
     * @returns {number} Percentile value
     */
    percentile(numbers, p) {
        const sorted = [...numbers].sort((a, b) => a - b);
        const pos = (sorted.length - 1) * p / 100;
        const base = Math.floor(pos);
        const rest = pos - base;
        
        if (sorted[base + 1] !== undefined) {
            return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
        }
        return sorted[base];
    }
}

module.exports = {
    LRUCache,
    ConnectionPool,
    QueryCache,
    PerformanceMonitor
};