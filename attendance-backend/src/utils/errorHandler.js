const { ApplicationError } = require('./errors');

/**
 * Global error handler middleware
 */
class ErrorHandler {
    /**
     * Handle errors in the application
     * @param {Error} error - Error to handle
     * @param {Object} req - Express request object
     * @param {Object} res - Express response object
     * @param {Function} next - Next middleware function
     */
    static handleError(error, req, res, next) {
        // Log the error
        console.error('Error occurred:', {
            name: error.name,
            message: error.message,
            stack: error.stack,
            timestamp: new Date().toISOString()
        });

        // Send appropriate response
        if (error instanceof ApplicationError) {
            return res.status(this.getStatusCode(error)).json(error.toJSON());
        }

        // Handle unexpected errors
        return res.status(500).json({
            error: 'InternalServerError',
            message: 'An unexpected error occurred',
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Get HTTP status code for error
     * @param {ApplicationError} error - Error to get status code for
     * @returns {number} HTTP status code
     */
    static getStatusCode(error) {
        switch (error.code) {
            case 'VALIDATION_ERROR':
                return 400;
            case 'AUTH_ERROR':
                return 401;
            case 'FORBIDDEN':
                return 403;
            case 'NOT_FOUND':
                return 404;
            case 'CONFLICT':
                return 409;
            default:
                return 500;
        }
    }

    /**
     * Wrap an async route handler with error handling
     * @param {Function} handler - Async route handler
     * @returns {Function} Wrapped handler
     */
    static asyncHandler(handler) {
        return async (req, res, next) => {
            try {
                await handler(req, res, next);
            } catch (error) {
                next(error);
            }
        };
    }

    /**
     * Create a rate limiter middleware
     * @param {Object} options - Rate limiter options
     * @returns {Function} Rate limiter middleware
     */
    static rateLimiter(options = {}) {
        const defaults = {
            windowMs: 15 * 60 * 1000, // 15 minutes
            max: 100 // limit each IP to 100 requests per windowMs
        };
        const settings = { ...defaults, ...options };
        const requests = new Map();

        return (req, res, next) => {
            const ip = req.ip;
            const now = Date.now();
            const windowStart = now - settings.windowMs;

            // Clean up old requests
            if (requests.has(ip)) {
                requests.get(ip).timestamps = requests.get(ip).timestamps.filter(
                    time => time > windowStart
                );
            }

            // Initialize or update request count
            if (!requests.has(ip)) {
                requests.set(ip, { timestamps: [now] });
            } else {
                requests.get(ip).timestamps.push(now);
            }

            // Check if limit is exceeded
            if (requests.get(ip).timestamps.length > settings.max) {
                return res.status(429).json({
                    error: 'RateLimitExceeded',
                    message: 'Too many requests, please try again later',
                    timestamp: new Date().toISOString()
                });
            }

            next();
        };
    }

    /**
     * Create a timeout middleware
     * @param {number} timeout - Timeout in milliseconds
     * @returns {Function} Timeout middleware
     */
    static timeout(timeout = 30000) {
        return (req, res, next) => {
            const timeoutId = setTimeout(() => {
                res.status(408).json({
                    error: 'RequestTimeout',
                    message: 'Request took too long to process',
                    timestamp: new Date().toISOString()
                });
            }, timeout);

            res.on('finish', () => {
                clearTimeout(timeoutId);
            });

            next();
        };
    }

    /**
     * Create a body size limiter middleware
     * @param {string} limit - Size limit (e.g., '1mb')
     * @returns {Function} Body size limiter middleware
     */
    static bodySizeLimit(limit = '1mb') {
        return (req, res, next) => {
            const contentLength = req.headers['content-length'];
            if (contentLength) {
                const size = parseInt(contentLength);
                const maxSize = this.parseSize(limit);
                if (size > maxSize) {
                    return res.status(413).json({
                        error: 'PayloadTooLarge',
                        message: `Request body size exceeds ${limit}`,
                        timestamp: new Date().toISOString()
                    });
                }
            }
            next();
        };
    }

    /**
     * Parse size string to bytes
     * @param {string} size - Size string (e.g., '1mb')
     * @returns {number} Size in bytes
     */
    static parseSize(size) {
        const units = {
            b: 1,
            kb: 1024,
            mb: 1024 * 1024,
            gb: 1024 * 1024 * 1024
        };
        const match = size.match(/^(\d+)([kmg]?b)$/i);
        if (!match) {
            throw new Error('Invalid size format');
        }
        const [, value, unit] = match;
        return parseInt(value) * units[unit.toLowerCase()];
    }
}

module.exports = ErrorHandler;