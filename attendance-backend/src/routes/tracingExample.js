const express = require('express');
const router = express.Router();
const { traceAsyncFunction, traceDatabaseQuery, tracer } = require('../middleware/privacyAwareTracingMiddleware');

// Example of privacy-aware tracing in a route handler
router.get('/stats', traceAsyncFunction(async (req, res) => {
    const spanId = tracer.startSpan(req.traceId, {
        name: 'get_attendance_stats',
        type: 'database_operation'
    });

    try {
        // Example database query with privacy-aware tracing
        const dbResult = await traceDatabaseQuery(async () => {
            // Your actual database query would go here
            // Only aggregate numbers are returned, no PII
            return {
                totalRecords: 100,
                activeStudents: 50,
                attendanceRate: 95.5
            };
        })();

        tracer.endSpan(spanId);

        res.json({
            success: true,
            data: dbResult
        });
    } catch (error) {
        tracer.endSpan(spanId, { error: true });
        throw error;
    }
}));

// Get current system metrics
router.get('/metrics', async (req, res) => {
    const metrics = tracer.getMetrics();
    res.json(metrics);
});

module.exports = router;