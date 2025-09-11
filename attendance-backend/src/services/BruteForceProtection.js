const redis = require('redis');
const { promisify } = require('util');
const config = require('../config');

/**
 * Brute Force Protection Service
 * Implements rate limiting and account lockout for failed authentication attempts
 */
class BruteForceProtection {
  constructor() {
    this.redis = redis.createClient(config.redis);
    this.getAsync = promisify(this.redis.get).bind(this.redis);
    this.setAsync = promisify(this.redis.set).bind(this.redis);
    this.incrAsync = promisify(this.redis.incr).bind(this.redis);
    this.expireAsync = promisify(this.redis.expire).bind(this.redis);
    
    // Configuration
    this.maxAttempts = 5; // Max failed attempts before lockout
    this.lockoutDuration = 15 * 60; // 15 minutes in seconds
    this.attemptWindow = 60 * 60; // 1 hour window for attempts
    this.ipRateLimit = 100; // Max requests per IP per hour
  }

  /**
   * Initialize Redis connection
   */
  async initialize() {
    return new Promise((resolve, reject) => {
      this.redis.on('connect', () => {
        console.log('✓ Connected to Redis for brute force protection');
        resolve();
      });

      this.redis.on('error', (error) => {
        console.error('Redis connection error:', error);
        reject(error);
      });
    });
  }

  /**
   * Get Redis key for tracking failed attempts
   */
  getAttemptsKey(identifier, type = 'user') {
    return `auth:attempts:${type}:${identifier}`;
  }

  /**
   * Get Redis key for tracking IP rate limits
   */
  getIpKey(ip) {
    return `auth:ip:${ip}`;
  }

  /**
   * Check if an account or IP is locked out
   */
  async isLocked(identifier, type = 'user') {
    const key = this.getAttemptsKey(identifier, type);
    const attempts = await this.getAsync(key);
    return attempts && parseInt(attempts) >= this.maxAttempts;
  }

  /**
   * Record a failed authentication attempt
   */
  async recordFailedAttempt(identifier, ip, type = 'user') {
    const key = this.getAttemptsKey(identifier, type);
    const ipKey = this.getIpKey(ip);

    // Increment failed attempts counter
    const attempts = await this.incrAsync(key);
    if (attempts === 1) {
      // Set expiration on first failed attempt
      await this.expireAsync(key, this.attemptWindow);
    }

    // Increment IP-based counter
    await this.incrAsync(ipKey);
    await this.expireAsync(ipKey, this.attemptWindow);

    // Check if we should lock the account
    if (attempts >= this.maxAttempts) {
      await this.lockAccount(identifier, type);
      throw new Error('ACCOUNT_LOCKED');
    }

    return {
      remainingAttempts: this.maxAttempts - attempts,
      isLocked: false
    };
  }

  /**
   * Lock an account
   */
  async lockAccount(identifier, type = 'user') {
    const key = this.getAttemptsKey(identifier, type);
    await this.setAsync(key, this.maxAttempts.toString());
    await this.expireAsync(key, this.lockoutDuration);

    // Log security event
    console.warn(`Account locked due to too many failed attempts: ${type}:${identifier}`);
  }

  /**
   * Reset failed attempts counter
   */
  async resetAttempts(identifier, type = 'user') {
    const key = this.getAttemptsKey(identifier, type);
    await this.redis.del(key);
  }

  /**
   * Check IP-based rate limit
   */
  async checkIpRateLimit(ip) {
    const key = this.getIpKey(ip);
    const attempts = await this.getAsync(key);
    
    if (attempts && parseInt(attempts) >= this.ipRateLimit) {
      throw new Error('IP_RATE_LIMITED');
    }

    return {
      remaining: this.ipRateLimit - (attempts ? parseInt(attempts) : 0)
    };
  }

  /**
   * Get lockout status with details
   */
  async getLockoutStatus(identifier, type = 'user') {
    const key = this.getAttemptsKey(identifier, type);
    const attempts = await this.getAsync(key);
    
    if (!attempts) {
      return {
        isLocked: false,
        remainingAttempts: this.maxAttempts,
        attemptsCount: 0
      };
    }

    const attemptsCount = parseInt(attempts);
    return {
      isLocked: attemptsCount >= this.maxAttempts,
      remainingAttempts: Math.max(0, this.maxAttempts - attemptsCount),
      attemptsCount
    };
  }

  /**
   * Middleware to check brute force protection
   */
  middleware() {
    return async (req, res, next) => {
      const ip = req.ip;
      const identifier = req.body.email || req.body.username || ip;

      try {
        // Check IP rate limit first
        await this.checkIpRateLimit(ip);

        // Check if account is locked
        if (await this.isLocked(identifier)) {
          return res.status(429).json({
            error: 'Too many failed attempts. Account temporarily locked.',
            code: 'ACCOUNT_LOCKED',
            retryAfter: this.lockoutDuration
          });
        }

        // Attach protection service to request for later use
        req.bruteForce = this;
        next();

      } catch (error) {
        if (error.message === 'IP_RATE_LIMITED') {
          return res.status(429).json({
            error: 'Too many requests from this IP',
            code: 'IP_RATE_LIMITED',
            retryAfter: this.attemptWindow
          });
        }
        next(error);
      }
    };
  }

  /**
   * Close Redis connection
   */
  async close() {
    return new Promise((resolve) => {
      this.redis.quit(() => {
        resolve();
      });
    });
  }
}

module.exports = BruteForceProtection;