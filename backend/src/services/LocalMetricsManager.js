const path = require('path');
const debug = require('debug')('attendance:metrics-manager');
const QueryBuilder = require('../utils/QueryBuilder');

/**
 * Local system metrics manager for privacy-preserving performance monitoring.
 * This version uses in-memory aggregation and batch writing for efficiency.
 */
class LocalMetricsManager {
  constructor(db, config = {}) {
    if (!db) {
      throw new Error('A database instance is required for LocalMetricsManager.');
    }
    this.db = db;
    this.config = {
      flushInterval: 10000, // 10 seconds
      retentionDays: 90,
      ...config,
    };

    this.metricBuffer = new Map();
    this.flushTimer = null;
    this.metricTypes = new Map();
  }

  /**
   * Initialize metrics database, tables, and load metric types.
   */
  async initialize() {
    await this.createMetricsTables();
    await this.loadMetricTypes();
    // Start the flush timer only after initialization is complete
    this.flushTimer = setInterval(() => this.flush(), this.config.flushInterval);
    debug('LocalMetricsManager initialized.');
  }

  /**
   * Gracefully shut down, flushing any buffered metrics.
   */
  async shutdown() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flush();
    debug('LocalMetricsManager shut down.');
  }

  /**
   * Create metrics tables and indexes if they don't exist.
   */
  async createMetricsTables() {
    const tableQueries = [
      `CREATE TABLE IF NOT EXISTS metric_types (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL UNIQUE
      )`,
      `CREATE TABLE IF NOT EXISTS system_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        school_id TEXT NOT NULL,
        metric_type_id INTEGER NOT NULL,
        path TEXT NOT NULL,
        timestamp INTEGER NOT NULL, -- Unix timestamp for the aggregation window
        request_count INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        total_response_time REAL NOT NULL DEFAULT 0,
        min_response_time REAL,
        max_response_time REAL,
        FOREIGN KEY (metric_type_id) REFERENCES metric_types(id),
        UNIQUE(school_id, metric_type_id, path, timestamp)
      )`,
    ];
    const indexQueries = [
      'CREATE INDEX IF NOT EXISTS idx_metrics_school_timestamp ON system_metrics (school_id, timestamp)',
      'CREATE INDEX IF NOT EXISTS idx_metrics_type_path ON system_metrics (metric_type_id, path)',
    ];
    const initialMetricTypes = [
      { id: 1, name: 'api' }, { id: 2, name: 'database' },
      { id: 3, name: 'auth' }, { id: 4, name: 'sync' },
    ];

    try {
      await this.db.beginTransaction();
      for (const query of [...tableQueries, ...indexQueries]) {
        await this.db.run(query);
      }
      for (const type of initialMetricTypes) {
        await this.db.run('INSERT OR IGNORE INTO metric_types (id, name) VALUES (?, ?)', [type.id, type.name]);
      }
      await this.db.commitTransaction();
      debug('Metrics tables and indexes verified/created.');
    } catch (error) {
      await this.db.rollbackTransaction();
      debug('Error creating metrics tables:', error);
      throw error;
    }
  }

  /**
   * Load metric types from the database into memory.
   */
  async loadMetricTypes() {
    const types = await this.db.all('SELECT id, name FROM metric_types');
    types.forEach(type => this.metricTypes.set(type.name, type.id));
    debug('Metric types loaded into memory.');
  }

  /**
   * Record a metric event by adding it to the in-memory buffer.
   */
  recordMetric(data) {
    const { school_id = 'system', metric_type, path, error_count = 0, response_time } = data;
    
    const typeId = this.metricTypes.get(metric_type);
    if (!typeId) {
      debug(`Invalid metric type, ignoring: ${metric_type}`);
      return;
    }

    const sanitizedPath = this.sanitizePath(path);
    // Align timestamp to the start of the current flush interval window
    const timestamp = Math.floor(Date.now() / this.config.flushInterval) * this.config.flushInterval;
    const key = `${school_id}|${typeId}|${sanitizedPath}|${timestamp}`;

    let entry = this.metricBuffer.get(key);
    if (!entry) {
      entry = {
        school_id,
        metric_type_id: typeId,
        path: sanitizedPath,
        timestamp: Math.floor(timestamp / 1000), // Store as Unix seconds
        request_count: 0,
        error_count: 0,
        total_response_time: 0,
        min_response_time: response_time ?? Infinity,
        max_response_time: response_time ?? -Infinity,
      };
    }

    entry.request_count += 1;
    entry.error_count += error_count;
    if (response_time != null) {
      entry.total_response_time += response_time;
      entry.min_response_time = Math.min(entry.min_response_time, response_time);
      entry.max_response_time = Math.max(entry.max_response_time, response_time);
    }
    
    this.metricBuffer.set(key, entry);
  }

  /**
   * Flush buffered metrics to the database using a single transaction.
   */
  async flush() {
    if (this.metricBuffer.size === 0) {
      return;
    }

    const batch = Array.from(this.metricBuffer.values());
    this.metricBuffer.clear();
    debug(`Flushing ${batch.length} aggregated metrics to the database.`);

    try {
      await this.db.beginTransaction();
      const stmt = await this.db.prepare(`
        INSERT INTO system_metrics (school_id, metric_type_id, path, timestamp, request_count, error_count, total_response_time, min_response_time, max_response_time)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(school_id, metric_type_id, path, timestamp) DO UPDATE SET
          request_count = request_count + excluded.request_count,
          error_count = error_count + excluded.error_count,
          total_response_time = total_response_time + excluded.total_response_time,
          min_response_time = MIN(min_response_time, excluded.min_response_time),
          max_response_time = MAX(max_response_time, excluded.max_response_time)
      `);

      for (const metric of batch) {
        // Clean up response times if no time was recorded
        const minTime = metric.min_response_time === Infinity ? null : metric.min_response_time;
        const maxTime = metric.max_response_time === -Infinity ? null : metric.max_response_time;

        await stmt.run(
          metric.school_id, metric.metric_type_id, metric.path, metric.timestamp,
          metric.request_count, metric.error_count, metric.total_response_time,
          minTime, maxTime
        );
      }
      await stmt.finalize();
      await this.db.commitTransaction();
    } catch (error) {
      await this.db.rollbackTransaction();
      debug('Error flushing metrics to database:', error);
    }
  }

  /**
   * Sanitize path to remove potential PII like UUIDs and numeric IDs.
   */
  sanitizePath(path) {
    if (!path) return 'unknown';
    return path
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:uuid')
      .replace(/\/\d+/g, '/:id')
      .replace(/\?.*$/, ''); // Remove query string
  }

  /**
   * Get aggregated daily metrics for a specified number of days.
   */
  async getDailyMetrics(daysAgo = 7) {
    const query = new QueryBuilder()
      .select('system_metrics', [
        "strftime('%Y-%m-%d', timestamp, 'unixepoch') as metric_date",
        'mt.name as metric_type',
        'SUM(request_count) as total_requests',
        'SUM(error_count) as total_errors',
        'CASE WHEN SUM(request_count) > 0 THEN SUM(total_response_time) / SUM(request_count) ELSE 0 END as avg_response_time',
        'MAX(max_response_time) as peak_response_time',
      ])
      .join('metric_types as mt', 'system_metrics.metric_type_id = mt.id')
      .where({ 'timestamp': { operator: '>=', value: Math.floor(Date.now() / 1000) - (daysAgo * 86400) } })
      .groupBy(['metric_date', 'metric_type'])
      .orderBy('metric_date DESC, metric_type')
      .build();
    
    return this.db.all(query.sql, query.params);
  }

  /**
   * Clean up old metrics data based on the configured retention period.
   */
  async cleanup() {
    const retentionTimestamp = Math.floor(Date.now() / 1000) - (this.config.retentionDays * 86400);
    debug(`Cleaning up metrics older than ${new Date(retentionTimestamp * 1000).toISOString()}`);
    try {
      const result = await this.db.run('DELETE FROM system_metrics WHERE timestamp < ?', [retentionTimestamp]);
      debug(`Cleaned up ${result.changes} old metric records.`);
      // VACUUM can be intensive; run it during low-traffic periods if needed.
      // await this.db.run('VACUUM');
    } catch (error) {
      debug('Error cleaning up metrics:', error);
    }
  }
}

module.exports = LocalMetricsManager;