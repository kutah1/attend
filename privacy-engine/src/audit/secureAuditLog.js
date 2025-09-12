const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const readline = require('readline');

const randomBytes = promisify(crypto.randomBytes);
const stat = promisify(fs.stat);
const appendFile = promisify(fs.appendFile);
const readdir = promisify(fs.readdir);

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
     * @param {Buffer} encryptionKey - 32-byte key for AES-256-GCM
     * @param {Buffer} hmacKey - Key for HMAC-SHA256
     */
    async initialize(encryptionKey, hmacKey) {
        if (!Buffer.isBuffer(encryptionKey) || encryptionKey.length !== 32) {
            throw new Error('Invalid encryptionKey: Must be a 32-byte Buffer.');
        }
        if (!Buffer.isBuffer(hmacKey) || hmacKey.length < 32) {
            throw new Error('Invalid hmacKey: Must be a Buffer of at least 32 bytes.');
        }

        this.options.encryptionKey = encryptionKey;
        this.options.hmacKey = hmacKey;

        if (!fs.existsSync(this.options.logPath)) {
            fs.mkdirSync(this.options.logPath, { recursive: true });
        }
        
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
            throw new Error('Audit log not initialized. Call initialize() first.');
        }

        const timestamp = new Date().toISOString();
        const encryptedData = await this.encryptSensitiveData(data);
        
        const logEntry = {
            timestamp,
            action,
            userId,
            data: encryptedData
        };

        const hmac = crypto.createHmac('sha256', this.options.hmacKey);
        hmac.update(JSON.stringify(logEntry));
        const signature = hmac.digest('hex');

        const finalEntry = { ...logEntry, signature };
        await this.writeLogEntry(finalEntry);
    }

    /**
     * Encrypt sensitive data in log entries
     * @param {Object} data - Data to encrypt
     * @returns {Object} Encrypted data object
     */
    async encryptSensitiveData(data) {
        const iv = await randomBytes(12); // 12 bytes for GCM is recommended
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
    decryptSensitiveData(encryptedData) {
        try {
            const iv = Buffer.from(encryptedData.iv, 'base64');
            const tag = Buffer.from(encryptedData.tag, 'base64');
            
            const decipher = crypto.createDecipheriv('aes-256-gcm', this.options.encryptionKey, iv);
            decipher.setAuthTag(tag);
            
            let decrypted = decipher.update(encryptedData.encrypted, 'base64', 'utf8');
            decrypted += decipher.final('utf8');
            
            return JSON.parse(decrypted);
        } catch (error) {
            console.error("Decryption failed:", error);
            throw new Error("Failed to decrypt log data. It may be corrupted or tampered with.");
        }
    }

    /**
     * Write a log entry to the current log file
     * @param {Object} entry - Log entry to write
     */
    async writeLogEntry(entry) {
        await this.rotateLogIfNeeded();
        
        const serializedEntry = JSON.stringify(entry) + '\n';
        await appendFile(this.currentLogFile, serializedEntry, 'utf8');
        this.currentLogSize += Buffer.byteLength(serializedEntry);
    }

    /**
     * Rotate log file if size threshold is reached or file doesn't exist.
     */
    async rotateLogIfNeeded() {
        const fileExists = this.currentLogFile && fs.existsSync(this.currentLogFile);
        if (!fileExists || this.currentLogSize >= this.options.rotationSize) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const newLogFile = path.join(this.options.logPath, `audit-${timestamp}-${crypto.randomBytes(4).toString('hex')}.log`);
            
            this.currentLogFile = newLogFile;
            this.currentLogSize = 0;
            await appendFile(newLogFile, '', 'utf8'); // Create the file
        }
    }

    /**
     * Verify the integrity of a single log file using a streaming approach.
     * @param {string} logFile - Path to the log file
     * @returns {Promise<boolean>} True if log file integrity is verified
     */
    async verifyLogIntegrity(logFile) {
        const fileStream = fs.createReadStream(logFile);
        const rl = readline.createInterface({
            input: fileStream,
            crlfDelay: Infinity
        });

        for await (const line of rl) {
            try {
                const entry = JSON.parse(line);
                const { signature, ...entryData } = entry;
                if (!signature) return false; // Entry is incomplete or corrupt

                const hmac = crypto.createHmac('sha256', this.options.hmacKey);
                hmac.update(JSON.stringify(entryData));
                const computedSignature = hmac.digest('hex');
                
                if (computedSignature !== signature) {
                    return false; // Integrity check failed
                }
            } catch (e) {
                console.error(`Failed to parse log line in ${logFile}:`, line);
                return false; // Corrupted line
            }
        }
        
        return true;
    }

    /**
     * Search audit logs with optional filters using a streaming approach.
     * @param {Object} filters - Search filters (startDate, endDate, action, userId, includeSensitive)
     * @returns {Promise<Array>} Matching log entries
     */
    async searchLogs(filters = {}) {
        const logFiles = await readdir(this.options.logPath);
        const results = [];

        for (const file of logFiles.sort()) { // Process logs in chronological order
            const filePath = path.join(this.options.logPath, file);
            const fileStream = fs.createReadStream(filePath);
            const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

            for await (const line of rl) {
                try {
                    const entry = JSON.parse(line);
                    if (this.matchesFilters(entry, filters)) {
                        if (filters.includeSensitive) {
                            entry.data = this.decryptSensitiveData(entry.data);
                        } else {
                            delete entry.data; // Remove encrypted data if not requested
                        }
                        results.push(entry);
                    }
                } catch (e) {
                    // Ignore corrupted lines during search, but maybe log this issue
                    console.warn(`Skipping corrupted log line in ${file}:`, line);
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
        const entryTimestamp = new Date(entry.timestamp);
        if (filters.startDate && entryTimestamp < new Date(filters.startDate)) {
            return false;
        }
        if (filters.endDate && entryTimestamp > new Date(filters.endDate)) {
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

module.exports = SecureAuditLog;