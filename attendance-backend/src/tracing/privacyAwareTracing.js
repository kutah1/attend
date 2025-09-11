const { v4: uuidv4 } = require('uuid');
const { EventEmitter } = require('events');
const { createClient } = require('@supabase/supabase-js');

/**
 * Privacy-aware tracing system that ensures no PII is exposed
 * and only stores aggregated metrics in Supabase
 */
class PrivacyAwareTracing extends EventEmitter {
    constructor(options = {}) {
        super();
        this.options = {
            samplingRate: 1.0,
            maxTraceDuration: 30000,
            aggregationInterval: 60000, // Aggregate metrics every minute
            ...options
        };

        this.traces = new Map();
        this.activeSpans = new Map();
        this.metrics = {
            requestCounts: {},
            errorCounts: {},
            responseTimes: {},
            lastAggregation: Date.now()
        };

        // Start aggregation process
        this.startAggregation();
    }

    /**
     * Initialize Supabase client - reuse existing connection
     * @param {Object} supabaseClient - Existing Supabase client
     */
    setSupabaseClient(supabaseClient) {
        this.supabase = supabaseClient;
    }

    /**
     * Start a new trace with privacy controls
     * @param {Object} context - Trace context
     * @returns {string} Trace ID
     */
    startTrace(context = {}) {
        if (Math.random() > this.options.samplingRate) {
            return null;
        }

        const traceId = uuidv4();
        const timestamp = Date.now();

        // Store only non-PII metadata
        this.traces.set(traceId, {
            id: traceId,
            startTime: timestamp,
            endTime: null,
            path: this.sanitizePath(context.url), // Remove query params and PII
            method: context.method,
            spans: [],
            metrics: {
                duration: 0,
                spanCount: 0,
                errorCount: 0
            }
        });

        return traceId;
    }

    /**
     * Sanitize URL path to remove PII
     * @param {string} url - URL to sanitize
     * @returns {string} Sanitized path
     */
    sanitizePath(url) {
        if (!url) return 'unknown';
        try {
            const urlObj = new URL(url, 'http://example.com');
            // Replace dynamic parts with placeholders
            return urlObj.pathname.replace(/\/[0-9]+/g, '/:id')
                               .replace(/\/[0-9a-f]{8,}/g, '/:hash');
        } catch {
            // If URL parsing fails, do basic sanitization
            return url.split('?')[0] // Remove query string
                     .replace(/\/[0-9]+/g, '/:id');
        }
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

        const spanId = uuidv4();
        const timestamp = Date.now();

        // Store only non-PII span data
        const span = {
            id: spanId,
            traceId,
            name: spanInfo.name,
            type: spanInfo.type,
            startTime: timestamp,
            endTime: null,
            status: 'active'
        };

        const trace = this.traces.get(traceId);
        trace.spans.push(span);
        this.activeSpans.set(spanId, span);

        return spanId;
    }

    /**
     * End a span and update metrics
     * @param {string} spanId - Span ID
     * @param {Object} result - Span result
     */
    endSpan(spanId, result = {}) {
        const span = this.activeSpans.get(spanId);
        if (!span) return;

        span.endTime = Date.now();
        span.duration = span.endTime - span.startTime;
        span.status = result.error ? 'error' : 'success';

        // Update metrics without storing PII
        this.updateMetrics(span);

        this.activeSpans.delete(spanId);

        const trace = this.traces.get(span.traceId);
        if (trace && this.isTraceComplete(trace)) {
            this.finalizeTrace(trace);
        }
    }

    /**
     * Update metrics for reporting
     * @param {Object} span - Completed span
     */
    updateMetrics(span) {
        const trace = this.traces.get(span.traceId);
        if (!trace) return;

        const key = `${trace.method}:${trace.path}`;
        
        // Update request counts
        this.metrics.requestCounts[key] = (this.metrics.requestCounts[key] || 0) + 1;

        // Update error counts if applicable
        if (span.status === 'error') {
            this.metrics.errorCounts[key] = (this.metrics.errorCounts[key] || 0) + 1;
        }

        // Update response times
        if (!this.metrics.responseTimes[key]) {
            this.metrics.responseTimes[key] = {
                count: 0,
                total: 0,
                min: Infinity,
                max: 0
            };
        }

        const stats = this.metrics.responseTimes[key];
        stats.count++;
        stats.total += span.duration;
        stats.min = Math.min(stats.min, span.duration);
        stats.max = Math.max(stats.max, span.duration);
    }

    /**
     * Check if trace is complete
     * @param {Object} trace - Trace to check
     * @returns {boolean}
     */
    isTraceComplete(trace) {
        return trace.spans.every(span => span.endTime !== null);
    }

    /**
     * Finalize a trace and calculate metrics
     * @param {Object} trace - Trace to finalize
     */
    finalizeTrace(trace) {
        trace.endTime = Date.now();
        trace.metrics.duration = trace.endTime - trace.startTime;
        trace.metrics.spanCount = trace.spans.length;
        trace.metrics.errorCount = trace.spans.filter(s => s.status === 'error').length;

        // Clean up trace data
        this.traces.delete(trace.id);
    }

    /**
     * Start metrics aggregation process
     */
    startAggregation() {
        setInterval(() => this.aggregateMetrics(), this.options.aggregationInterval);
    }

    /**
     * Aggregate and store metrics in Supabase
     */
    async aggregateMetrics() {
        const now = Date.now();
        const timestamp = new Date().toISOString();
        
        // Calculate aggregated metrics
        const metrics = Object.entries(this.metrics.requestCounts).map(([path, count]) => {
            const errors = this.metrics.errorCounts[path] || 0;
            const respTimes = this.metrics.responseTimes[path] || { count: 0, total: 0, min: 0, max: 0 };
            
            return {
                path,
                timestamp,
                request_count: count,
                error_count: errors,
                avg_response_time: respTimes.count ? respTimes.total / respTimes.count : 0,
                min_response_time: respTimes.min === Infinity ? 0 : respTimes.min,
                max_response_time: respTimes.max,
                success_rate: count ? ((count - errors) / count) * 100 : 100
            };
        });

        // Store in Supabase if client is available
        if (this.supabase && metrics.length > 0) {
            try {
                await this.supabase
                    .from('system_metrics')
                    .insert(metrics);
            } catch (error) {
                console.error('Failed to store metrics:', error);
            }
        }

        // Reset metrics
        this.metrics = {
            requestCounts: {},
            errorCounts: {},
            responseTimes: {},
            lastAggregation: now
        };
    }

    /**
     * Get current metrics snapshot
     * @returns {Object} Current metrics
     */
    getMetrics() {
        return {
            timestamp: new Date().toISOString(),
            metrics: {
                paths: Object.keys(this.metrics.requestCounts),
                totalRequests: Object.values(this.metrics.requestCounts).reduce((a, b) => a + b, 0),
                totalErrors: Object.values(this.metrics.errorCounts).reduce((a, b) => a + b, 0),
                activeTraces: this.traces.size,
                activeSpans: this.activeSpans.size
            }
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

module.exports = new PrivacyAwareTracing();