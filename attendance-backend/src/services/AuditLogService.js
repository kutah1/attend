const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');
const QueryBuilder = require('../utils/QueryBuilder');

/**
 * Audit Log Service
 * Implements comprehensive logging for sensitive operations with log rotation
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
  }

  /**
   * Initialize audit logging
   */
  async initialize() {
    await this.createAuditTable();
    await this.ensureLogDirectory();
    await this.setupLogRotation();
  }

  /**
   * Create audit log table
   */
  async createAuditTable() {
    const query = new QueryBuilder()
      .select('sqlite_master', ['COUNT(*) as count'])
      .where({
        'type': 'table',
        'name': 'audit_log'
      })
      .build();

    const { count } = await this.db.get(query.sql, query.params);

    if (count === 0) {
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

      // Create indexes for efficient querying
      await this.db.run('CREATE INDEX idx_audit_timestamp ON audit_log(timestamp)');
      await this.db.run('CREATE INDEX idx_audit_action ON audit_log(action)');
      await this.db.run('CREATE INDEX idx_audit_actor ON audit_log(actor_id, actor_type)');
      await this.db.run('CREATE INDEX idx_audit_school ON audit_log(school_id)');
      await this.db.run('CREATE INDEX idx_audit_resource ON audit_log(resource_type, resource_id)');
      await this.db.run('CREATE INDEX idx_audit_severity ON audit_log(severity)');
    }
  }

  /**
   * Ensure log directory exists
   */
  async ensureLogDirectory() {
    await fs.mkdir(this.config.logDirectory, { recursive: true });
  }

  /**
   * Log an audit event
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
      // Begin transaction
      await this.db.beginTransaction();

      // Insert into database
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

      // Write to encrypted file log
      await this.writeToFile({
        id: result.id,
        timestamp: new Date().toISOString(),
        ...event
      });

      await this.db.commitTransaction();

      // Check if rotation is needed
      await this.checkRotation();

    } catch (error) {
      await this.db.rollbackTransaction();
      throw error;
    }
  }

  /**
   * Write log entry to encrypted file
   */
  async writeToFile(entry) {
    const logFile = path.join(
      this.config.logDirectory,
      `audit-${new Date().toISOString().split('T')[0]}.log.enc`
    );

    const encryptedEntry = this.encrypt(JSON.stringify(entry));

    await fs.appendFile(logFile, encryptedEntry + '\n');
  }

  /**
   * Encrypt log entry
   */
  encrypt(data) {
    if (!this.config.encryptionKey) {
      throw new Error('Audit log encryption key not configured');
    }

    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(
      'aes-256-gcm',
      Buffer.from(this.config.encryptionKey, 'base64'),
      iv
    );

    const encrypted = Buffer.concat([
      cipher.update(data, 'utf8'),
      cipher.final()
    ]);

    const tag = cipher.getAuthTag();

    return Buffer.concat([
      iv,
      tag,
      encrypted
    ]).toString('base64');
  }

  /**
   * Decrypt log entry
   */
  decrypt(encryptedData) {
    if (!this.config.encryptionKey) {
      throw new Error('Audit log encryption key not configured');
    }

    const data = Buffer.from(encryptedData, 'base64');
    const iv = data.slice(0, 16);
    const tag = data.slice(16, 32);
    const encrypted = data.slice(32);

    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      Buffer.from(this.config.encryptionKey, 'base64'),
      iv
    );

    decipher.setAuthTag(tag);

    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final()
    ]).toString('utf8');
  }

  /**
   * Check if log rotation is needed
   */
  async checkRotation() {
    const currentLogFile = path.join(
      this.config.logDirectory,
      `audit-${new Date().toISOString().split('T')[0]}.log.enc`
    );

    try {
      const stats = await fs.stat(currentLogFile);
      if (stats.size >= this.config.rotationSizeBytes) {
        await this.rotateLog(currentLogFile);
      }
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  /**
   * Rotate log file
   */
  async rotateLog(logFile) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const rotatedFile = logFile.replace('.log.enc', `.${timestamp}.log.enc`);
    
    await fs.rename(logFile, rotatedFile);
  }

  /**
   * Setup scheduled log rotation and cleanup
   */
  setupLogRotation() {
    // Check for rotation every hour
    setInterval(async () => {
      try {
        await this.checkRotation();
        await this.cleanupOldLogs();
      } catch (error) {
        console.error('Log rotation error:', error);
      }
    }, 60 * 60 * 1000);
  }

  /**
   * Clean up old logs
   */
  async cleanupOldLogs() {
    const retentionDate = new Date();
    retentionDate.setDate(retentionDate.getDate() - this.config.retentionDays);

    const files = await fs.readdir(this.config.logDirectory);
    
    for (const file of files) {
      if (!file.endsWith('.log.enc')) continue;

      const filePath = path.join(this.config.logDirectory, file);
      const stats = await fs.stat(filePath);

      if (stats.mtime < retentionDate) {
        await fs.unlink(filePath);
      }
    }

    // Clean up database records
    const query = new QueryBuilder()
      .delete('audit_log')
      .where({
        'timestamp': {
          operator: '<',
          value: retentionDate.toISOString()
        }
      })
      .build();

    await this.db.run(query.sql, query.params);
  }

  /**
   * Search audit logs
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
      total: parseInt(total),
      page,
      pageSize: limit,
      totalPages: Math.ceil(total / limit)
    };
  }

  /**
   * Get audit stats
   */
  async getStats(schoolId, fromDate, toDate) {
    const query = new QueryBuilder()
      .select('audit_log', [
        'action',
        'severity',
        'COUNT(*) as count',
        "strftime('%Y-%m-%d', timestamp) as date"
      ])
      .where({
        'school_id': schoolId,
        'timestamp': {
          operator: 'BETWEEN',
          value: [fromDate, toDate]
        }
      })
      .orderBy(['date', 'action', 'severity'])
      .build();

    return await this.db.all(query.sql, query.params);
  }

  /**
   * Export audit logs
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
   * Convert logs to CSV format
   */
  convertToCSV(logs) {
    if (logs.length === 0) return '';

    const headers = Object.keys(logs[0]).join(',');
    const rows = logs.map(log => {
      return Object.values(log)
        .map(value => {
          if (typeof value === 'string' && value.includes(',')) {
            return `"${value}"`;
          }
          return value;
        })
        .join(',');
    });

    return [headers, ...rows].join('\n');
  }
}

module.exports = AuditLogService;