const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');
const debug = require('debug')('attendance:audit-log');
const QueryBuilder = require('../utils/QueryBuilder');

const LOCK_FILE = '.audit.lock';

/**
 * Audit Log Service
 * Implements comprehensive logging for sensitive operations with log rotation and encryption.
 */
class AuditLogService {
  constructor(db, config = {}) {
    this.db = db;
    this.config = {
      logDirectory: path.join(process.cwd(), 'logs', 'audit'),
      rotationSizeBytes: 10 * 1024 * 1024, // 10MB
      retentionDays: 90,
      encryptionKey: process.env.AUDIT_LOG_KEY,
      ...config
    };
    this.rotationTimer = null;
    this.isRotating = false;

    if (!this.config.encryptionKey) {
      throw new Error('AUDIT_LOG_KEY is not defined. Audit logging requires an encryption key.');
    }
    try {
      const keyBytes = Buffer.from(this.config.encryptionKey, 'base64');
      if (keyBytes.length !== 32) {
        throw new Error('Encryption key must be a 32-byte, base64-encoded string.');
      }
    } catch (e) {
      throw new Error('Invalid AUDIT_LOG_KEY. Must be a base64-encoded string.');
    }
  }

  /**
   * Initialize audit logging, create tables, and set up rotation.
   */
  async initialize() {
    await this.createAuditTable();
    await this.ensureLogDirectory();
    this.setupScheduledTasks();
    debug('AuditLogService initialized.');
  }

  /**
   * Gracefully shut down the service, clearing any timers.
   */
  shutdown() {
    if (this.rotationTimer) {
      clearTimeout(this.rotationTimer);
      this.rotationTimer = null;
      debug('Audit log rotation task shut down.');
    }
  }

  /**
   * Create the audit_log table if it doesn't exist.
   */
  async createAuditTable() {
    const { count } = await this.db.get("SELECT COUNT(*) as count FROM sqlite_master WHERE type='table' AND name='audit_log'");

    if (count === 0) {
      debug('Creating audit_log table and indexes...');
      await this.db.run(`
        CREATE TABLE audit_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          timestamp TEXT NOT NULL DEFAULT (datetime('now')),
          action TEXT NOT NULL,
          actor_id TEXT NOT NULL,
          actor_type TEXT NOT NULL,
          school_id TEXT,
          resource_type TEXT NOT NULL,
          resource_id TEXT,
          old_value TEXT,
          new_value TEXT,
          metadata TEXT,
          ip_address TEXT,
          user_agent TEXT,
          status TEXT NOT NULL,
          severity TEXT NOT NULL,
          FOREIGN KEY (school_id) REFERENCES schools_local(school_id)
        )
      `);
      await this.db.run('CREATE INDEX idx_audit_timestamp ON audit_log(timestamp)');
      await this.db.run('CREATE INDEX idx_audit_actor ON audit_log(actor_id, actor_type)');
      await this.db.run('CREATE INDEX idx_audit_resource ON audit_log(resource_type, resource_id)');
      debug('audit_log table created.');
    }
  }

  /**
   * Ensure the log directory exists.
   */
  async ensureLogDirectory() {
    await fs.mkdir(this.config.logDirectory, { recursive: true });
  }

  /**
   * Log an audit event to the database and encrypted file.
   */
  async log(event) {
    const {
      action,
      actorId,
      actorType,
      schoolId,
      resourceType,
      resourceId,
      oldValue,
      newValue,
      metadata = {},
      ipAddress,
      userAgent,
      status = 'success',
      severity = 'info'
    } = event;

    try {
      await this.db.beginTransaction();

      const query = new QueryBuilder()
        .insert('audit_log', {
          action,
          actor_id: actorId,
          actor_type: actorType,
          school_id: schoolId,
          resource_type: resourceType,
          resource_id: resourceId,
          old_value: oldValue ? JSON.stringify(oldValue) : null,
          new_value: newValue ? JSON.stringify(newValue) : null,
          metadata: JSON.stringify(metadata),
          ip_address: ipAddress,
          user_agent: userAgent,
          status,
          severity
        })
        .build();

      const result = await this.db.run(query.sql, query.params);

      await this.writeToFile({
        id: result.id,
        timestamp: new Date().toISOString(),
        ...event
      });

      await this.db.commitTransaction();
      debug(`Logged event: ${action} by ${actorType}:${actorId}`);

      // Asynchronously check for rotation, no need to wait
      this.checkRotation().catch(err => debug('Error during post-log rotation check:', err));

    } catch (error) {
      debug('Error logging audit event, rolling back transaction:', error);
      await this.db.rollbackTransaction();
      throw error;
    }
  }

  /**
   * Write a log entry to an encrypted file.
   */
  async writeToFile(entry) {
    const logFile = path.join(this.config.logDirectory, `audit-${new Date().toISOString().split('T')[0]}.log.enc`);
    const encryptedEntry = this.encrypt(JSON.stringify(entry));
    await fs.appendFile(logFile, encryptedEntry + '\n');
  }

  /**
   * Encrypt data using AES-256-GCM.
   */
  encrypt(data) {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(this.config.encryptionKey, 'base64'), iv);
    const encrypted = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, encrypted]).toString('base64');
  }

  /**
   * Decrypt data encrypted with AES-256-GCM.
   */
  decrypt(encryptedData) {
    const data = Buffer.from(encryptedData, 'base64');
    const iv = data.slice(0, 16);
    const tag = data.slice(16, 32);
    const encrypted = data.slice(32);
    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(this.config.encryptionKey, 'base64'), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  }

  /**
   * Acquire a lock file to prevent concurrent rotation.
   */
  async acquireLock() {
    const lockPath = path.join(this.config.logDirectory, LOCK_FILE);
    try {
      await fs.writeFile(lockPath, String(process.pid), { flag: 'wx' });
      return true;
    } catch (error) {
      if (error.code === 'EEXIST') {
        debug('Rotation lock already held.');
      } else {
        debug('Error acquiring rotation lock:', error);
      }
      return false;
    }
  }

  /**
   * Release the lock file.
   */
  async releaseLock() {
    const lockPath = path.join(this.config.logDirectory, LOCK_FILE);
    try {
      await fs.unlink(lockPath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        debug('Error releasing rotation lock:', error);
      }
    }
  }

  /**
   * Check if log rotation is needed and perform it.
   */
  async checkRotation() {
    if (this.isRotating) return;

    const currentLogFile = path.join(this.config.logDirectory, `audit-${new Date().toISOString().split('T')[0]}.log.enc`);

    try {
      const stats = await fs.stat(currentLogFile);
      if (stats.size >= this.config.rotationSizeBytes) {
        await this.rotateLog(currentLogFile);
      }
    } catch (error) {
      if (error.code !== 'ENOENT') {
        debug('Error checking log file stats:', error);
      }
    }
  }

  /**
   * Rotate the specified log file.
   */
  async rotateLog(logFile) {
    if (!(await this.acquireLock())) {
      return;
    }
    this.isRotating = true;
    debug(`Rotating log file: ${logFile}`);
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const rotatedFile = logFile.replace('.log.enc', `.${timestamp}.log.enc`);
      await fs.rename(logFile, rotatedFile);
      debug(`Log file rotated to: ${rotatedFile}`);
    } catch (error) {
      debug('Error rotating log file:', error);
    } finally {
      await this.releaseLock();
      this.isRotating = false;
    }
  }

  /**
   * Set up scheduled tasks for log rotation and cleanup using a robust timeout pattern.
   */
  setupScheduledTasks() {
    const performTasks = async () => {
      try {
        debug('Running scheduled audit log tasks...');
        await this.checkRotation();
        await this.cleanupOldLogs();
        debug('Scheduled audit log tasks complete.');
      } catch (error) {
        debug('Error during scheduled log maintenance:', error);
      } finally {
        // Schedule the next run
        this.rotationTimer = setTimeout(performTasks, 60 * 60 * 1000);
      }
    };
    // Start the first task
    this.rotationTimer = setTimeout(performTasks, 60 * 60 * 1000);
  }

  /**
   * Clean up old log files and database records.
   */
  async cleanupOldLogs() {
    if (!(await this.acquireLock())) {
      return;
    }
    debug('Starting cleanup of old logs...');
    try {
      const retentionDate = new Date();
      retentionDate.setDate(retentionDate.getDate() - this.config.retentionDays);

      // Cleanup old files
      const files = await fs.readdir(this.config.logDirectory);
      for (const file of files) {
        if (!file.endsWith('.log.enc')) continue;
        const filePath = path.join(this.config.logDirectory, file);
        try {
          const stats = await fs.stat(filePath);
          if (stats.mtime < retentionDate) {
            await fs.unlink(filePath);
            debug(`Deleted old log file: ${file}`);
          }
        } catch (fileError) {
          debug(`Could not process file ${file} for cleanup:`, fileError);
        }
      }

      // Cleanup old database records
      const query = new QueryBuilder()
        .delete('audit_log')
        .where({ 'timestamp': { operator: '<', value: retentionDate.toISOString() } })
        .build();
      const result = await this.db.run(query.sql, query.params);
      if (result.changes > 0) {
        debug(`Cleaned up ${result.changes} old audit records from the database.`);
      }
    } catch (error) {
      debug('Error during log cleanup:', error);
    } finally {
      await this.releaseLock();
    }
  }

  /**
   * Search audit logs with pagination.
   */
  async search(filters, page = 1, limit = 50) {
    const offset = (page - 1) * limit;

    const query = new QueryBuilder()
      .select('audit_log')
      .where(filters)
      .orderBy('timestamp DESC')
      .limit(limit)
      .offset(offset)
      .build();

    const countQuery = new QueryBuilder()
      .select('audit_log', ['COUNT(*) as total'])
      .where(filters)
      .build();

    const [rows, [{ total }]] = await Promise.all([
      this.db.all(query.sql, query.params),
      this.db.all(countQuery.sql, countQuery.params)
    ]);

    return {
      rows,
      total: parseInt(total, 10),
      page,
      pageSize: limit,
      totalPages: Math.ceil(total / limit)
    };
  }

  /**
   * Get statistics about audit events.
   */
  async getStats(schoolId, fromDate, toDate) {
    const query = new QueryBuilder()
      .select('audit_log', ['action', 'severity', 'COUNT(*) as count', "strftime('%Y-%m-%d', timestamp) as date"])
      .where({
        'school_id': schoolId,
        'timestamp': { operator: 'BETWEEN', value: [fromDate, toDate] }
      })
      .groupBy(['date', 'action', 'severity'])
      .orderBy(['date', 'action', 'severity'])
      .build();

    return this.db.all(query.sql, query.params);
  }

  /**
   * Export audit logs to a specified format.
   */
  async exportLogs(filters, format = 'json') {
    const query = new QueryBuilder()
      .select('audit_log')
      .where(filters)
      .orderBy('timestamp DESC')
      .build();

    const rows = await this.db.all(query.sql, query.params);

    if (format === 'csv') {
      return this.convertToCSV(rows);
    }
    return rows;
  }

  /**
   * Convert an array of log objects to a CSV string.
   */
  convertToCSV(logs) {
    if (logs.length === 0) return '';

    const headers = Object.keys(logs[0]).join(',');
    const rows = logs.map(log =>
      Object.values(log)
        .map(value => {
          const strValue = String(value == null ? '' : value);
          if (strValue.includes(',')) {
            return `"${strValue.replace(/"/g, '""')}"`;
          }
          return strValue;
        })
        .join(',')
    );

    return [headers, ...rows].join('\n');
  }
}

module.exports = AuditLogService;