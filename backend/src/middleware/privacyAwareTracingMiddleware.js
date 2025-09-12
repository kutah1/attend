const tracer = require('../tracing/privacyAwareTracing');

/**
 * Create privacy-aware tracing middleware
 * @param {Object} options - Middleware options
 * @returns {Function} Express middleware
 */
function createTracingMiddleware(options = {}) {
    return (req, res, next) => {
        // Skip tracing for certain paths
        if (options.ignorePaths && options.ignorePaths.some(p => req.path.startsWith(p))) {
            return next();
        }

        // Start trace with sanitized data
        const traceId = tracer.startTrace({
            method: req.method,
            url: req.path, // Only use path, not full URL with query params
            userAgent: req.get('user-agent')?.split(' ')[0] // Only store browser/client type
        });

        if (!traceId) {
            return next();
        }

        // Create initial span
        const spanId = tracer.startSpan(traceId, {
            name: `${req.method} ${req.path}`,
            type: 'http'
        });

        // Attach IDs to request object
        req.traceId = traceId;
        req.spanId = spanId;

        // Track response
        res.on('finish', () => {
            tracer.endSpan(spanId, {
                status: res.statusCode,
                error: res.statusCode >= 400
            });
        });

        next();
    };
}

/**
 * Create async function wrapper with privacy-aware tracing
 * @param {Function} fn - Async function to wrap
 * @param {Object} options - Tracing options
 * @returns {Function} Wrapped function
 */
function traceAsyncFunction(fn, options = {}) {
    return async function tracedFunction(...args) {
        const req = args[0];
        if (!req || !req.traceId) {
            return fn.apply(this, args);
        }

        const spanId = tracer.startSpan(req.traceId, {
            name: options.name || fn.name,
            type: 'function'
        });

        try {
            const result = await fn.apply(this, args);
            tracer.endSpan(spanId);
            return result;
        } catch (error) {
            tracer.endSpan(spanId, { error: true });
            throw error;
        }
    };
}

/**
 * Create database query wrapper with privacy-aware tracing
 * @param {Function} queryFn - Database query function to wrap
 * @param {Object} options - Tracing options
 * @returns {Function} Wrapped function
 */
function traceDatabaseQuery(queryFn, options = {}) {
    return async function tracedQuery(...args) {
        const req = args[0];
        if (!req || !req.traceId) {
            return queryFn.apply(this, args);
        }

        const spanId = tracer.startSpan(req.traceId, {
            name: options.name || 'database_query',
            type: 'database'
        });

        try {
            const result = await queryFn.apply(this, args);
            // Only track success/failure and timing, not actual data
            tracer.endSpan(spanId, {
                success: true,
                rowCount: Array.isArray(result) ? result.length : 1
            });
            return result;
        } catch (error) {
            tracer.endSpan(spanId, { error: true });
            throw error;
        }
    };
}

module.exports = {
    createTracingMiddleware,
    traceAsyncFunction,
    traceDatabaseQuery,
    tracer
};