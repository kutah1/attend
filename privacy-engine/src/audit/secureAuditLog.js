const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');
const { promisify } = require('util');

const randomBytes = promisify(crypto.randomBytes);

class SecureAuditLog {
    constructor(options = {}) {
        this.options = {
            logPath: process.env.AUDIT_LOG_PATH || path.join(process.cwd(), 'audit-logs'),
            rotationSize: 10 * 1024 * 1024, // 10MB
            encryptionKey: null,
            hmacKey: null,
            ...options
        };
        
        this.currentLogFile = null;
        this.currentLogSize = 0;
    }

    /**
     * Initialize the audit logging system
     * @param {Buffer} encryptionKey - Key for encrypting sensitive log data
     * @param {Buffer} hmacKey - Key for HMAC signatures
     */
    async initialize(encryptionKey, hmacKey) {
        if (!Buffer.isBuffer(encryptionKey) || !Buffer.isBuffer(hmacKey)) {
            throw new Error('Invalid keys provided');
        }

        this.options.encryptionKey = encryptionKey;
        this.options.hmacKey = hmacKey;

        await fs.mkdir(this.options.logPath, { recursive: true });
        await this.rotateLogIfNeeded();
    }

    /**
     * Create a new log entry with encryption and HMAC
     * @param {string} action - The action being logged
     * @param {Object} data - The data to log
     * @param {string} userId - The ID of the user performing the action
     */
    async log(action, data, userId) {
        if (!this.options.encryptionKey || !this.options.hmacKey) {
            throw new Error('Audit log not initialized');
        }

        const timestamp = new Date().toISOString();
        const logEntry = {
            timestamp,
            action,
            userId,
            data: await this.encryptSensitiveData(data)
        };

        // Add HMAC signature
        const hmac = crypto.createHmac('sha256', this.options.hmacKey);
        hmac.update(JSON.stringify(logEntry));
        logEntry.signature = hmac.digest('hex');

        await this.writeLogEntry(logEntry);
    }

    /**
     * Encrypt sensitive data in log entries
     * @param {Object} data - Data to encrypt
     * @returns {Object} Encrypted data
     */
    async encryptSensitiveData(data) {
        const iv = await randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-gcm', this.options.encryptionKey, iv);
        
        let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'base64');
        encrypted += cipher.final('base64');
        
        return {
            iv: iv.toString('base64'),
            encrypted,
            tag: cipher.getAuthTag().toString('base64')
        };
    }

    /**
     * Decrypt sensitive data from log entries
     * @param {Object} encryptedData - Encrypted data object
     * @returns {Object} Decrypted data
     */
    async decryptSensitiveData(encryptedData) {
        const iv = Buffer.from(encryptedData.iv, 'base64');
        const tag = Buffer.from(encryptedData.tag, 'base64');
        
        const decipher = crypto.createDecipheriv('aes-256-gcm', this.options.encryptionKey, iv);
        decipher.setAuthTag(tag);
        
        let decrypted = decipher.update(encryptedData.encrypted, 'base64', 'utf8');
        decrypted += decipher.final('utf8');
        
        return JSON.parse(decrypted);
    }

    /**
     * Write a log entry to the current log file
     * @param {Object} entry - Log entry to write
     */
    async writeLogEntry(entry) {
        await this.rotateLogIfNeeded();
        
        const serializedEntry = JSON.stringify(entry) + '\n';
        await fs.appendFile(this.currentLogFile, serializedEntry, 'utf8');
        this.currentLogSize += Buffer.byteLength(serializedEntry);
    }

    /**
     * Rotate log file if size threshold is reached
     */
    async rotateLogIfNeeded() {
        if (!this.currentLogFile || this.currentLogSize >= this.options.rotationSize) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            this.currentLogFile = path.join(this.options.logPath, `audit-${timestamp}.log`);
            this.currentLogSize = 0;
        }
    }

    /**
     * Verify the integrity of a log file
     * @param {string} logFile - Path to log file
     * @returns {Promise<boolean>} True if log file integrity is verified
     */
    async verifyLogIntegrity(logFile) {
        const content = await fs.readFile(logFile, 'utf8');
        const entries = content.trim().split('\n').map(line => JSON.parse(line));
        
        for (const entry of entries) {
            const { signature, ...entryData } = entry;
            const hmac = crypto.createHmac('sha256', this.options.hmacKey);
            hmac.update(JSON.stringify(entryData));
            const computedSignature = hmac.digest('hex');
            
            if (computedSignature !== signature) {
                return false;
            }
        }
        
        return true;
    }

    /**
     * Search audit logs with optional filters
     * @param {Object} filters - Search filters (date range, action, userId)
     * @returns {Promise<Array>} Matching log entries
     */
    async searchLogs(filters = {}) {
        const logFiles = await fs.readdir(this.options.logPath);
        const results = [];

        for (const file of logFiles) {
            const content = await fs.readFile(path.join(this.options.logPath, file), 'utf8');
            const entries = content.trim().split('\n').map(line => JSON.parse(line));

            for (const entry of entries) {
                if (this.matchesFilters(entry, filters)) {
                    // Decrypt sensitive data if requested
                    if (filters.includeSensitive) {
                        entry.data = await this.decryptSensitiveData(entry.data);
                    }
                    results.push(entry);
                }
            }
        }

        return results;
    }

    /**
     * Check if a log entry matches the given filters
     * @param {Object} entry - Log entry
     * @param {Object} filters - Search filters
     * @returns {boolean} True if entry matches filters
     */
    matchesFilters(entry, filters) {
        if (filters.startDate && new Date(entry.timestamp) < new Date(filters.startDate)) {
            return false;
        }
        if (filters.endDate && new Date(entry.timestamp) > new Date(filters.endDate)) {
            return false;
        }
        if (filters.action && entry.action !== filters.action) {
            return false;
        }
        if (filters.userId && entry.userId !== filters.userId) {
            return false;
        }
        return true;
    }
}

module.exports = new SecureAuditLog();