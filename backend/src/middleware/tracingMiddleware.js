const tracer = require('../tracing/distributedTracing');

/**
 * Create tracing middleware
 * @param {Object} options - Middleware options
 * @returns {Function} Express middleware
 */
function createTracingMiddleware(options = {}) {
    // Create base middleware from tracer
    const baseMiddleware = tracer.createMiddleware();

    return (req, res, next) => {
        // Skip tracing for certain paths
        if (options.ignorePaths && options.ignorePaths.some(p => req.path.startsWith(p))) {
            return next();
        }

        // Apply base tracing
        baseMiddleware(req, res, next);

        // Trace request body if present
        if (req.body && Object.keys(req.body).length > 0) {
            tracer.addSpanEvent(req.spanId, 'request_body', {
                body: JSON.stringify(req.body)
            });
        }

        // Track response body
        const originalSend = res.send;
        res.send = function(body) {
            if (req.spanId) {
                tracer.addSpanEvent(req.spanId, 'response_body', {
                    body: typeof body === 'string' ? body : JSON.stringify(body)
                });
            }
            originalSend.apply(res, arguments);
        };
    };
}

/**
 * Create async function wrapper with tracing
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
            type: 'function',
            parentId: req.spanId,
            attributes: options.attributes || {}
        });

        try {
            const result = await fn.apply(this, args);
            tracer.endSpan(spanId, { result });
            return result;
        } catch (error) {
            tracer.endSpan(spanId, { error: error.message });
            throw error;
        }
    };
}

/**
 * Create database query wrapper with tracing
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
            type: 'database',
            parentId: req.spanId,
            attributes: {
                ...options.attributes,
                query: args[1] // Assuming second arg is the query
            }
        });

        try {
            const result = await queryFn.apply(this, args);
            tracer.endSpan(spanId, {
                rowCount: Array.isArray(result) ? result.length : 1
            });
            return result;
        } catch (error) {
            tracer.endSpan(spanId, { error: error.message });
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