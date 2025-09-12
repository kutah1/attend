const redis = require('redis');
const { promisify } = require('util');
const debug = require('debug')('attendance:brute-force');

class BruteForceError extends Error {
    constructor(message, code, retryAfter = null) {
        super(message);
        this.name = 'BruteForceError';
        this.code = code;
        this.retryAfter = retryAfter;
    }
}

class AccountLockedError extends BruteForceError {
    constructor(retryAfter) {
        super('Too many failed attempts. Account temporarily locked.', 'ACCOUNT_LOCKED', retryAfter);
    }
}

class RateLimitExceededError extends BruteForceError {
    constructor(retryAfter) {
        super('Too many requests from this IP.', 'IP_RATE_LIMITED', retryAfter);
    }
}

/**
 * Brute Force Protection Service
 * Implements rate limiting and account lockout for failed authentication attempts.
 */
class BruteForceProtection {
    constructor(config = {}) {
        this.config = {
            redisUrl: process.env.REDIS_URL,
            maxAttemptsPerUser: 5,
            lockoutDuration: 15 * 60, // 15 minutes
            attemptWindow: 60 * 60, // 1 hour
            maxRequestsPerIp: 100,
            ...config,
        };

        this.redis = redis.createClient({ url: this.config.redisUrl });
        this.isReady = false;

        this.redis.on('connect', () => debug('Connecting to Redis...'));
        this.redis.on('ready', () => {
            this.isReady = true;
            debug('✓ Connected to Redis for brute force protection.');
        });
        this.redis.on('error', (error) => {
            this.isReady = false;
            debug('Redis connection error:', error);
        });
        this.redis.on('reconnecting', () => debug('Reconnecting to Redis...'));

        // Promisify only the commands we need
        this.getAsync = promisify(this.redis.get).bind(this.redis);
        this.setExAsync = promisify(this.redis.setex).bind(this.redis);
        this.incrAsync = promisify(this.redis.incr).bind(this.redis);
        this.expireAsync = promisify(this.redis.expire).bind(this.redis);
        this.delAsync = promisify(this.redis.del).bind(this.redis);
    }

    /**
     * Gracefully shut down the Redis connection.
     */
    async shutdown() {
        if (this.redis && this.redis.connected) {
            return new Promise((resolve) => {
                this.redis.quit(() => {
                    debug('Redis connection closed.');
                    resolve();
                });
            });
        }
    }

    getKey(prefix, identifier) {
        return `auth:${prefix}:${identifier}`;
    }

    /**
     * Check if an account or IP is currently locked out.
     */
    async isLocked(identifier, type = 'user') {
        if (!this.isReady) return false;
        const key = this.getKey(`attempts:${type}`, identifier);
        const attempts = await this.getAsync(key);
        return attempts && parseInt(attempts, 10) >= this.config.maxAttemptsPerUser;
    }

    /**
     * Record a failed authentication attempt for a user and IP.
     */
    async recordFailedAttempt(identifier, ip, type = 'user') {
        if (!this.isReady) return;

        const userKey = this.getKey(`attempts:${type}`, identifier);
        const ipKey = this.getKey('ip', ip);

        const [userAttempts, ipRequests] = await Promise.all([
            this.incrementCounter(userKey, this.config.attemptWindow),
            this.incrementCounter(ipKey, this.config.attemptWindow),
        ]);

        if (ipRequests > this.config.maxRequestsPerIp) {
            throw new RateLimitExceededError(this.config.attemptWindow);
        }

        if (userAttempts >= this.config.maxAttemptsPerUser) {
            await this.lockAccount(identifier, type);
            throw new AccountLockedError(this.config.lockoutDuration);
        }

        return {
            remainingAttempts: this.config.maxAttemptsPerUser - userAttempts,
        };
    }

    /**
     * Atomically increment a counter and set its expiry on the first increment.
     */
    async incrementCounter(key, expiry) {
        const attempts = await this.incrAsync(key);
        if (attempts === 1) {
            await this.expireAsync(key, expiry);
        }
        return attempts;
    }

    /**
     * Explicitly lock an account.
     */
    async lockAccount(identifier, type = 'user') {
        if (!this.isReady) return;
        const key = this.getKey(`attempts:${type}`, identifier);
        await this.setExAsync(key, this.config.lockoutDuration, String(this.config.maxAttemptsPerUser));
        debug(`Account locked: ${type}:${identifier}`);
    }

    /**
     * Reset failed attempt counters for a user.
     */
    async resetAttempts(identifier, type = 'user') {
        if (!this.isReady) return;
        const key = this.getKey(`attempts:${type}`, identifier);
        await this.delAsync(key);
        debug(`Attempts reset for: ${type}:${identifier}`);
    }

    /**
     * Middleware to check IP-based rate limits before processing a request.
     */
    middleware() {
        return async (req, res, next) => {
            if (!this.isReady) {
                debug('Brute force protection not ready, skipping middleware.');
                return next();
            }

            const ip = req.ip;
            const ipKey = this.getKey('ip', ip);

            try {
                const requests = await this.incrementCounter(ipKey, this.config.attemptWindow);
                if (requests > this.config.maxRequestsPerIp) {
                    throw new RateLimitExceededError(this.config.attemptWindow);
                }

                // Attach the service to the request for route handlers to use
                req.bruteForce = this;
                next();
            } catch (error) {
                if (error instanceof BruteForceError) {
                    res.status(429).json({
                        error: error.message,
                        code: error.code,
                        retryAfter: error.retryAfter,
                    });
                } else {
                    next(error);
                }
            }
        };
    }
}

module.exports = BruteForceProtection;