const { v4: uuidv4 } = require('uuid');
const { EventEmitter } = require('events');

/**
 * Distributed tracing system for end-to-end request tracking
 */
class DistributedTracing extends EventEmitter {
    constructor(options = {}) {
        super();
        this.options = {
            samplingRate: 1.0, // Sample 100% of requests
            maxTraceDuration: 30000, // 30 seconds
            maxSpans: 1000, // Maximum spans per trace
            exportInterval: 5000, // 5 seconds
            ...options
        };

        this.traces = new Map();
        this.activeSpans = new Map();
        this.exportQueue = [];
        
        this.startExporting();
    }

    /**
     * Start a new trace
     * @param {Object} context - Trace context
     * @returns {string} Trace ID
     */
    startTrace(context = {}) {
        // Check sampling
        if (Math.random() > this.options.samplingRate) {
            return null;
        }

        const traceId = context.traceId || uuidv4();
        const timestamp = Date.now();

        this.traces.set(traceId, {
            id: traceId,
            startTime: timestamp,
            endTime: null,
            spans: [],
            context: {
                ...context,
                traceId
            },
            metadata: {
                service: process.env.SERVICE_NAME,
                environment: process.env.NODE_ENV,
                version: process.env.SERVICE_VERSION
            }
        });

        return traceId;
    }

    /**
     * Start a new span
     * @param {string} traceId - Parent trace ID
     * @param {Object} spanInfo - Span information
     * @returns {string} Span ID
     */
    startSpan(traceId, spanInfo) {
        if (!this.traces.has(traceId)) {
            return null;
        }

        const trace = this.traces.get(traceId);
        if (trace.spans.length >= this.options.maxSpans) {
            return null;
        }

        const spanId = uuidv4();
        const timestamp = Date.now();

        const span = {
            id: spanId,
            traceId,
            parentId: spanInfo.parentId,
            name: spanInfo.name,
            type: spanInfo.type,
            startTime: timestamp,
            endTime: null,
            attributes: spanInfo.attributes || {},
            events: [],
            status: 'active'
        };

        trace.spans.push(span);
        this.activeSpans.set(spanId, span);

        return spanId;
    }

    /**
     * End a span
     * @param {string} spanId - Span ID to end
     * @param {Object} result - Span result
     */
    endSpan(spanId, result = {}) {
        const span = this.activeSpans.get(spanId);
        if (!span) return;

        span.endTime = Date.now();
        span.status = result.error ? 'error' : 'success';
        span.result = result;

        this.activeSpans.delete(spanId);

        // Check if trace is complete
        const trace = this.traces.get(span.traceId);
        if (trace && this.isTraceComplete(trace)) {
            this.finalizeTrace(trace);
        }
    }

    /**
     * Add event to span
     * @param {string} spanId - Span ID
     * @param {string} name - Event name
     * @param {Object} attributes - Event attributes
     */
    addSpanEvent(spanId, name, attributes = {}) {
        const span = this.activeSpans.get(spanId);
        if (!span) return;

        span.events.push({
            name,
            timestamp: Date.now(),
            attributes
        });
    }

    /**
     * Set span attributes
     * @param {string} spanId - Span ID
     * @param {Object} attributes - Span attributes
     */
    setSpanAttributes(spanId, attributes) {
        const span = this.activeSpans.get(spanId);
        if (!span) return;

        span.attributes = {
            ...span.attributes,
            ...attributes
        };
    }

    /**
     * Check if trace is complete
     * @param {Object} trace - Trace to check
     * @returns {boolean} True if complete
     */
    isTraceComplete(trace) {
        return trace.spans.every(span => span.endTime !== null);
    }

    /**
     * Finalize a trace
     * @param {Object} trace - Trace to finalize
     */
    finalizeTrace(trace) {
        trace.endTime = Date.now();
        
        // Calculate trace metrics
        trace.metrics = {
            duration: trace.endTime - trace.startTime,
            spanCount: trace.spans.length,
            errorCount: trace.spans.filter(s => s.status === 'error').length,
            events: trace.spans.reduce((sum, s) => sum + s.events.length, 0)
        };

        // Add to export queue
        this.exportQueue.push(trace);
        
        // Remove from active traces
        this.traces.delete(trace.id);

        this.emit('trace_completed', {
            traceId: trace.id,
            duration: trace.metrics.duration,
            spans: trace.metrics.spanCount
        });
    }

    /**
     * Start trace export process
     */
    startExporting() {
        setInterval(() => this.exportTraces(), this.options.exportInterval);
    }

    /**
     * Export completed traces
     */
    async exportTraces() {
        if (this.exportQueue.length === 0) return;

        const traces = [...this.exportQueue];
        this.exportQueue = [];

        try {
            await this.exportToStorage(traces);
            this.emit('traces_exported', { count: traces.length });
        } catch (error) {
            this.emit('export_error', error);
            // Put traces back in queue
            this.exportQueue.unshift(...traces);
        }
    }

    /**
     * Export traces to storage
     * @param {Array} traces - Traces to export
     */
    async exportToStorage(traces) {
        // Implement your storage export logic here
        // This could be to a tracing backend like Jaeger or Zipkin
        console.log(`Exporting ${traces.length} traces`);
    }

    /**
     * Create middleware for Express
     * @returns {Function} Express middleware
     */
    createMiddleware() {
        return (req, res, next) => {
            const traceId = this.startTrace({
                type: 'http_request',
                method: req.method,
                url: req.url,
                userAgent: req.get('user-agent'),
                clientIp: req.ip
            });

            if (!traceId) {
                return next();
            }

            const spanId = this.startSpan(traceId, {
                name: `${req.method} ${req.path}`,
                type: 'http',
                attributes: {
                    http: {
                        method: req.method,
                        url: req.url,
                        headers: req.headers
                    }
                }
            });

            // Attach to request for use in routes
            req.traceId = traceId;
            req.spanId = spanId;

            // Track response
            res.on('finish', () => {
                this.endSpan(spanId, {
                    status: res.statusCode,
                    headers: res._headers,
                    error: res.statusCode >= 400
                });
            });

            next();
        };
    }

    /**
     * Create trace context for external calls
     * @param {string} traceId - Current trace ID
     * @returns {Object} Trace context headers
     */
    createTraceContext(traceId) {
        if (!traceId) return {};

        return {
            'X-Trace-ID': traceId,
            'X-Span-ID': uuidv4()
        };
    }

    /**
     * Parse trace context from headers
     * @param {Object} headers - Request headers
     * @returns {Object} Trace context
     */
    parseTraceContext(headers) {
        return {
            traceId: headers['x-trace-id'],
            parentId: headers['x-span-id']
        };
    }

    /**
     * Get active traces
     * @returns {Object} Active traces info
     */
    getActiveTraces() {
        return {
            count: this.traces.size,
            traces: Array.from(this.traces.values()).map(t => ({
                id: t.id,
                duration: Date.now() - t.startTime,
                spans: t.spans.length,
                complete: this.isTraceComplete(t)
            }))
        };
    }

    /**
     * Clean up old traces
     */
    cleanup() {
        const now = Date.now();
        for (const [traceId, trace] of this.traces.entries()) {
            if (now - trace.startTime > this.options.maxTraceDuration) {
                // Force complete any active spans
                trace.spans
                    .filter(s => !s.endTime)
                    .forEach(s => this.endSpan(s.id, { error: 'timeout' }));
                
                this.finalizeTrace(trace);
            }
        }
    }
}

module.exports = new DistributedTracing();