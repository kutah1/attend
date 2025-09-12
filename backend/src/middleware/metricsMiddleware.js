const metricsManager = require('../services/LocalMetricsManager');
const debug = require('debug')('attendance:metrics-middleware');

/**
 * Middleware to automatically record API metrics
 */
function metricsMiddleware(options = {}) {
  const { ignorePaths = [] } = options;

  return async (req, res, next) => {
    // Skip metrics for certain paths
    if (ignorePaths.some(p => req.path.startsWith(p))) {
      return next();
    }

    const start = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - start;
      const schoolId = req.user?.schoolId || 'anonymous';
      const isError = res.statusCode >= 400;

      const metric = {
        school_id: schoolId,
        metric_type: 'api',
        path: req.path,
        method: req.method,
        status_code: res.statusCode,
        request_count: 1,
        error_count: isError ? 1 : 0,
        response_time: duration,
        user_id: req.user?.id,
        api_key_id: req.user?.keyId,
      };

      metricsManager.recordMetric(metric).catch(err => {
        debug('Error recording API metric:', err);
      });
    });

    next();
  };
}

/**
 * Database operation metrics wrapper
 */
function withDatabaseMetrics(operation, schoolId, operationName) {
  const opName = operationName || operation.name || 'unknown_db_op';

  return async (...args) => {
    const start = Date.now();
    try {
      const result = await operation(...args);
      const duration = Date.now() - start;

      // Record successful operation
      await metricsManager.recordMetric({
        school_id: schoolId,
        metric_type: 'database',
        operation: opName,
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
        operation: opName,
        response_time: duration,
        error_count: 1
      });

      debug(`Error in instrumented DB operation '${opName}':`, error);
      throw error;
    }
  };
}

module.exports = {
  metricsMiddleware,
  withDatabaseMetrics
};