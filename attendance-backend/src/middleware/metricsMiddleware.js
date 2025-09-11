const metricsManager = require('../services/LocalMetricsManager');

/**
 * Middleware to automatically record API metrics
 */
function metricsMiddleware(options = {}) {
  return async (req, res, next) => {
    // Skip metrics for certain paths
    if (options.ignorePaths && options.ignorePaths.some(p => req.path.startsWith(p))) {
      return next();
    }

    const start = Date.now();

    // Store original end function
    const originalEnd = res.end;

    // Override end function to capture response
    res.end = function(...args) {
      const duration = Date.now() - start;

      // Record metric
      metricsManager.recordMetric({
        school_id: req.user?.school_id || 'anonymous',
        metric_type: 'api',
        path: req.path,
        request_count: 1,
        error_count: res.statusCode >= 400 ? 1 : 0,
        response_time: duration
      }).catch(err => {
        // Log error but don't affect the response
        console.error('Error recording metric:', err);
      });

      // Call original end
      originalEnd.apply(res, args);
    };

    next();
  };
}

/**
 * Database operation metrics wrapper
 */
function withDatabaseMetrics(operation, schoolId) {
  return async (...args) => {
    const start = Date.now();
    try {
      const result = await operation(...args);
      const duration = Date.now() - start;

      // Record successful operation
      await metricsManager.recordMetric({
        school_id: schoolId,
        metric_type: 'database',
        path: operation.name || 'unknown',
        response_time: duration,
        error_count: 0
      });

      return result;
    } catch (error) {
      const duration = Date.now() - start;

      // Record failed operation
      await metricsManager.recordMetric({
        school_id: schoolId,
        metric_type: 'database',
        path: operation.name || 'unknown',
        response_time: duration,
        error_count: 1
      });

      throw error;
    }
  };
}

module.exports = {
  metricsMiddleware,
  withDatabaseMetrics
};