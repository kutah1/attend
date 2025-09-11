const path = require('path');
const LocalDatabase = require('./LocalDatabase');

/**
 * Local system metrics manager for privacy-preserving performance monitoring
 */
class LocalMetricsManager {
  constructor() {
    this.metricsDb = null;
    this.metricsPath = path.join(process.env.LOCAL_DB_PATH || './data', 'metrics.db');
  }

  /**
   * Initialize metrics database
   */
  async initialize() {
    this.metricsDb = new LocalDatabase(this.metricsPath);
    await this.metricsDb.initialize();
    await this.createMetricsTables();
  }

  /**
   * Create metrics tables and indexes
   */
  async createMetricsTables() {
    const tableQueries = [
      // Metric types lookup table
      `CREATE TABLE IF NOT EXISTS metric_types (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL UNIQUE
      )`,

      // System metrics table
      `CREATE TABLE IF NOT EXISTS system_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        school_id TEXT NOT NULL,
        metric_date DATE NOT NULL,
        metric_time TEXT NOT NULL,
        metric_type_id INTEGER NOT NULL,
        path TEXT NOT NULL,
        request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
        error_count INTEGER NOT NULL DEFAULT 0 CHECK (error_count >= 0),
        avg_response_time REAL NOT NULL DEFAULT 0,
        min_response_time REAL NOT NULL DEFAULT 0,
        max_response_time REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (metric_type_id) REFERENCES metric_types(id),
        CHECK (error_count <= request_count),
        CHECK (avg_response_time >= 0),
        CHECK (min_response_time >= 0),
        CHECK (max_response_time >= 0),
        CHECK (max_response_time >= min_response_time),
        CHECK (avg_response_time >= min_response_time),
        CHECK (avg_response_time <= max_response_time),
        CHECK (date(metric_date) <= date('now'))
      )`
    ];

    const indexQueries = [
      'CREATE INDEX IF NOT EXISTS idx_metrics_school_date ON system_metrics (school_id, metric_date)',
      'CREATE INDEX IF NOT EXISTS idx_metrics_type_path ON system_metrics (metric_type_id, path)',
      'CREATE INDEX IF NOT EXISTS idx_metrics_created ON system_metrics (created_at)'
    ];

    const triggerQueries = [
      // Auto cleanup trigger
      `CREATE TRIGGER IF NOT EXISTS cleanup_old_metrics
       AFTER INSERT ON system_metrics
       BEGIN
         DELETE FROM system_metrics 
         WHERE date(metric_date) < date('now', '-90 days');
       END`
    ];

    // Insert metric types if not exists
    const metricTypes = [
      { id: 1, name: 'api' },
      { id: 2, name: 'database' },
      { id: 3, name: 'auth' },
      { id: 4, name: 'sync' }
    ];

    try {
      await this.metricsDb.beginTransaction();

      for (const query of [...tableQueries, ...indexQueries, ...triggerQueries]) {
        await this.metricsDb.run(query);
      }

      // Insert metric types
      for (const type of metricTypes) {
        await this.metricsDb.run(
          'INSERT OR IGNORE INTO metric_types (id, name) VALUES (?, ?)',
          [type.id, type.name]
        );
      }

      await this.metricsDb.commitTransaction();
      console.log('✓ Metrics tables and indexes created');
    } catch (error) {
      await this.metricsDb.rollbackTransaction();
      throw error;
    }
  }

  /**
   * Record a metric
   */
  async recordMetric(data) {
    const {
      school_id,
      metric_type,
      path,
      request_count = 1,
      error_count = 0,
      response_time
    } = data;

    try {
      // Get metric type id
      const typeRow = await this.metricsDb.get(
        'SELECT id FROM metric_types WHERE name = ?',
        [metric_type]
      );

      if (!typeRow) {
        throw new Error(`Invalid metric type: ${metric_type}`);
      }

      const now = new Date();
      const metric = {
        school_id,
        metric_date: now.toISOString().split('T')[0],
        metric_time: now.toISOString().split('T')[1],
        metric_type_id: typeRow.id,
        path: this.sanitizePath(path),
        request_count,
        error_count,
        avg_response_time: response_time,
        min_response_time: response_time,
        max_response_time: response_time
      };

      await this.metricsDb.run(`
        INSERT INTO system_metrics (
          school_id, metric_date, metric_time, metric_type_id, path,
          request_count, error_count, avg_response_time,
          min_response_time, max_response_time
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        metric.school_id,
        metric.metric_date,
        metric.metric_time,
        metric.metric_type_id,
        metric.path,
        metric.request_count,
        metric.error_count,
        metric.avg_response_time,
        metric.min_response_time,
        metric.max_response_time
      ]);

    } catch (error) {
      console.error('Error recording metric:', error);
      // Don't throw - metrics should never break the main application
    }
  }

  /**
   * Sanitize path to remove PII
   */
  sanitizePath(path) {
    if (!path) return 'unknown';
    return path
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:uuid')
      .replace(/\/\d+/g, '/:id')
      .replace(/\?.*$/, '');
  }

  /**
   * Get daily performance metrics
   */
  async getDailyMetrics(daysAgo = 7) {
    return this.metricsDb.all(`
      SELECT 
        m.metric_date,
        mt.name as metric_type,
        sum(m.request_count) as total_requests,
        sum(m.error_count) as total_errors,
        avg(m.avg_response_time) as avg_response_time,
        max(m.max_response_time) as peak_response_time
      FROM system_metrics m
      JOIN metric_types mt ON m.metric_type_id = mt.id
      WHERE m.metric_date >= date('now', ?)
      GROUP BY m.metric_date, mt.name
      ORDER BY m.metric_date DESC, mt.name
    `, [`-${daysAgo} days`]);
  }

  /**
   * Get performance issues by endpoint
   */
  async getPerformanceIssues() {
    return this.metricsDb.all(`
      SELECT 
        m.path,
        mt.name as metric_type,
        avg(m.avg_response_time) as avg_response_time,
        sum(m.request_count) as total_requests,
        sum(m.error_count) as total_errors,
        CASE 
          WHEN sum(m.request_count) > 0 
          THEN ROUND(CAST(sum(m.error_count) AS FLOAT) / sum(m.request_count) * 100, 2)
          ELSE 0 
        END as error_rate
      FROM system_metrics m
      JOIN metric_types mt ON m.metric_type_id = mt.id
      WHERE m.metric_date >= date('now', '-7 days')
      GROUP BY m.path, mt.name
      HAVING total_requests > 0
      ORDER BY avg_response_time DESC
      LIMIT 10
    `);
  }

  /**
   * Get hourly metrics for current day
   */
  async getHourlyMetrics() {
    return this.metricsDb.all(`
      SELECT 
        strftime('%Y-%m-%d %H:00', metric_date || ' ' || metric_time) as hour,
        sum(request_count) as total_requests,
        sum(error_count) as total_errors,
        avg(avg_response_time) as avg_response_time,
        max(max_response_time) as peak_response_time
      FROM system_metrics
      WHERE metric_date = date('now')
      GROUP BY strftime('%Y-%m-%d %H:00', metric_date || ' ' || metric_time)
      ORDER BY hour DESC
    `);
  }

  /**
   * Get API endpoint usage patterns
   */
  async getApiUsagePatterns() {
    return this.metricsDb.all(`
      SELECT 
        path,
        count(*) as hit_count,
        sum(request_count) as total_requests,
        avg(avg_response_time) as avg_response_time,
        sum(error_count) as total_errors
      FROM system_metrics
      WHERE 
        metric_type_id = (SELECT id FROM metric_types WHERE name = 'api')
        AND metric_date >= date('now', '-30 days')
      GROUP BY path
      ORDER BY total_requests DESC
    `);
  }

  /**
   * Get metrics database health status
   */
  async getHealth() {
    try {
      const stats = await this.metricsDb.getStats();
      const health = await this.metricsDb.healthCheck();
      return {
        status: 'healthy',
        stats,
        health
      };
    } catch (error) {
      return {
        status: 'error',
        error: error.message
      };
    }
  }

  /**
   * Cleanup old metrics data
   */
  async cleanup() {
    try {
      await this.metricsDb.run(`
        DELETE FROM system_metrics 
        WHERE date(metric_date) < date('now', '-90 days')
      `);
      await this.metricsDb.optimize();
    } catch (error) {
      console.error('Error cleaning up metrics:', error);
    }
  }
}

module.exports = new LocalMetricsManager();