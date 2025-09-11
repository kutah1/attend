/**
 * Advanced rate limiter with intelligent queuing and adaptive limits
 */
class RateLimiter {
    constructor(options = {}) {
        this.options = {
            windowMs: 60000, // 1 minute default
            maxRequests: 100, // Max requests per window
            queueSize: 1000, // Max queue size
            burstMultiplier: 2, // Allow temporary burst
            adaptiveThresholds: true, // Enable adaptive thresholds
            concurrentLimit: 10, // Max concurrent requests
            ...options
        };

        this.requests = new Map(); // IP -> requests[]
        this.queue = new Map(); // IP -> Queue
        this.processing = new Set(); // Currently processing requests
        this.metrics = {
            totalRequests: 0,
            queuedRequests: 0,
            rejectedRequests: 0,
            processedRequests: 0
        };

        // Start cleanup interval
        setInterval(() => this.cleanup(), this.options.windowMs);
    }

    /**
     * Check if request should be rate limited
     * @param {string} ip - Client IP
     * @returns {Promise<boolean>} True if request should proceed
     */
    async shouldLimit(ip) {
        this.metrics.totalRequests++;

        // Check concurrent limit
        if (this.processing.size >= this.options.concurrentLimit) {
            return this.handleConcurrencyLimit(ip);
        }

        // Get or create request tracker
        if (!this.requests.has(ip)) {
            this.requests.set(ip, []);
        }

        const requests = this.requests.get(ip);
        const now = Date.now();

        // Remove old requests
        const windowStart = now - this.options.windowMs;
        while (requests.length && requests[0] < windowStart) {
            requests.shift();
        }

        // Check if under limit
        if (requests.length < this.getCurrentLimit(ip)) {
            requests.push(now);
            this.processing.add(ip);
            return true;
        }

        // Handle rate limit exceeded
        return this.handleRateLimit(ip);
    }

    /**
     * Handle concurrent limit exceeded
     * @param {string} ip - Client IP
     * @returns {Promise<boolean>} True if request should proceed
     */
    async handleConcurrencyLimit(ip) {
        // Check if should queue
        if (this.shouldQueue(ip)) {
            return await this.queueRequest(ip);
        }

        this.metrics.rejectedRequests++;
        return false;
    }

    /**
     * Handle rate limit exceeded
     * @param {string} ip - Client IP
     * @returns {Promise<boolean>} True if request should proceed
     */
    async handleRateLimit(ip) {
        // Allow burst if under burst limit
        const burstLimit = this.getCurrentLimit(ip) * this.options.burstMultiplier;
        const requests = this.requests.get(ip);
        
        if (requests.length < burstLimit) {
            requests.push(Date.now());
            this.processing.add(ip);
            return true;
        }

        // Check if should queue
        if (this.shouldQueue(ip)) {
            return await this.queueRequest(ip);
        }

        this.metrics.rejectedRequests++;
        return false;
    }

    /**
     * Queue a request for later processing
     * @param {string} ip - Client IP
     * @returns {Promise<boolean>} Promise that resolves when request can proceed
     */
    async queueRequest(ip) {
        if (!this.queue.has(ip)) {
            this.queue.set(ip, []);
        }

        const queue = this.queue.get(ip);
        if (queue.length >= this.options.queueSize) {
            this.metrics.rejectedRequests++;
            return false;
        }

        this.metrics.queuedRequests++;
        return new Promise((resolve) => {
            queue.push({
                timestamp: Date.now(),
                resolve
            });

            // Process queue after delay
            setTimeout(() => this.processQueue(ip), this.getBackoffDelay(ip));
        });
    }

    /**
     * Process queued requests
     * @param {string} ip - Client IP
     */
    async processQueue(ip) {
        if (!this.queue.has(ip)) return;

        const queue = this.queue.get(ip);
        const requests = this.requests.get(ip) || [];

        while (queue.length > 0 && requests.length < this.getCurrentLimit(ip)) {
            const request = queue.shift();
            requests.push(Date.now());
            this.processing.add(ip);
            request.resolve(true);
            this.metrics.processedRequests++;
        }
    }

    /**
     * Mark request as completed
     * @param {string} ip - Client IP
     */
    complete(ip) {
        this.processing.delete(ip);
        this.processQueue(ip);
    }

    /**
     * Get current rate limit for IP
     * @param {string} ip - Client IP
     * @returns {number} Current rate limit
     */
    getCurrentLimit(ip) {
        if (!this.options.adaptiveThresholds) {
            return this.options.maxRequests;
        }

        // Calculate adaptive limit based on recent behavior
        const requests = this.requests.get(ip) || [];
        const recentRequests = requests.filter(
            time => time > Date.now() - this.options.windowMs
        ).length;

        // Increase limit for well-behaved clients
        if (recentRequests < this.options.maxRequests * 0.5) {
            return Math.min(
                this.options.maxRequests * 2,
                this.options.maxRequests + Math.floor(recentRequests * 0.1)
            );
        }

        // Decrease limit for aggressive clients
        if (recentRequests > this.options.maxRequests * 0.8) {
            return Math.max(
                this.options.maxRequests * 0.5,
                this.options.maxRequests - Math.floor(recentRequests * 0.1)
            );
        }

        return this.options.maxRequests;
    }

    /**
     * Calculate backoff delay for queued requests
     * @param {string} ip - Client IP
     * @returns {number} Delay in milliseconds
     */
    getBackoffDelay(ip) {
        const queueLength = (this.queue.get(ip) || []).length;
        const baseDelay = 1000; // 1 second
        return Math.min(
            baseDelay * Math.pow(1.5, queueLength),
            30000 // Max 30 seconds
        );
    }

    /**
     * Check if request should be queued
     * @param {string} ip - Client IP
     * @returns {boolean} True if request should be queued
     */
    shouldQueue(ip) {
        const queue = this.queue.get(ip) || [];
        return queue.length < this.options.queueSize;
    }

    /**
     * Cleanup old requests and queued items
     */
    cleanup() {
        const now = Date.now();
        const windowStart = now - this.options.windowMs;

        // Cleanup requests
        for (const [ip, requests] of this.requests.entries()) {
            const filtered = requests.filter(time => time > windowStart);
            if (filtered.length === 0) {
                this.requests.delete(ip);
            } else {
                this.requests.set(ip, filtered);
            }
        }

        // Cleanup queues
        for (const [ip, queue] of this.queue.entries()) {
            const filtered = queue.filter(
                item => now - item.timestamp < this.options.windowMs
            );
            if (filtered.length === 0) {
                this.queue.delete(ip);
            } else {
                this.queue.set(ip, filtered);
            }
        }
    }

    /**
     * Get rate limiter metrics
     * @returns {Object} Current metrics
     */
    getMetrics() {
        return {
            ...this.metrics,
            activeConnections: this.processing.size,
            queueSizes: Object.fromEntries(
                Array.from(this.queue.entries()).map(
                    ([ip, queue]) => [ip, queue.length]
                )
            ),
            currentLimits: Object.fromEntries(
                Array.from(this.requests.keys()).map(
                    ip => [ip, this.getCurrentLimit(ip)]
                )
            )
        };
    }
}

module.exports = new RateLimiter();