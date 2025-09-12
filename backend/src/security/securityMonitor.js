const crypto = require('crypto');
const EventEmitter = require('events');
const jwt = require('jsonwebtoken');

/**
 * Comprehensive security monitoring and intrusion detection system
 */
class SecurityMonitor extends EventEmitter {
    constructor(options = {}) {
        super();
        this.options = {
            scanInterval: 300000, // 5 minutes
            failedLoginThreshold: 5, // Failed logins before alert
            bruteForceWindow: 300000, // 5 minutes window for brute force detection
            suspiciousIPs: new Set(), // Known suspicious IPs
            rateLimit: {
                window: 60000, // 1 minute
                maxRequests: 100 // Max requests per window
            },
            ...options
        };

        this.alerts = [];
        this.loginAttempts = new Map(); // IP -> attempts[]
        this.requestCounts = new Map(); // IP -> requests[]
        this.sessions = new Map(); // sessionId -> sessionInfo
        this.anomalyScores = new Map(); // IP -> score

        // Start monitoring intervals
        this.startMonitoring();
    }

    /**
     * Monitor security events
     * @param {Object} event - Security event to monitor
     */
    async monitorEvent(event) {
        try {
            // Analyze event
            const risk = await this.analyzeRisk(event);
            
            // Update anomaly score
            this.updateAnomalyScore(event.ip, risk);

            // Check for specific threats
            await Promise.all([
                this.checkBruteForce(event),
                this.checkSQLInjection(event),
                this.checkXSS(event),
                this.checkRequestRate(event),
                this.checkSuspiciousPatterns(event)
            ]);

            // Log event for analysis
            await this.logSecurityEvent(event);

        } catch (error) {
            this.emit('error', { type: 'monitoring_error', error });
        }
    }

    /**
     * Analyze risk level of an event
     * @param {Object} event - Event to analyze
     * @returns {number} Risk score (0-1)
     */
    async analyzeRisk(event) {
        let riskScore = 0;

        // Check IP reputation
        if (this.options.suspiciousIPs.has(event.ip)) {
            riskScore += 0.5;
        }

        // Check anomaly score
        const anomalyScore = this.anomalyScores.get(event.ip) || 0;
        riskScore += anomalyScore * 0.3;

        // Check request patterns
        if (await this.hasAnomalousPattern(event)) {
            riskScore += 0.2;
        }

        // Check payload size
        if (event.payloadSize > 1000000) { // 1MB
            riskScore += 0.1;
        }

        return Math.min(riskScore, 1);
    }

    /**
     * Check for brute force attempts
     * @param {Object} event - Login event
     */
    async checkBruteForce(event) {
        if (event.type !== 'login') return;

        if (!this.loginAttempts.has(event.ip)) {
            this.loginAttempts.set(event.ip, []);
        }

        const attempts = this.loginAttempts.get(event.ip);
        const now = Date.now();

        // Clean old attempts
        while (attempts.length && attempts[0] < now - this.options.bruteForceWindow) {
            attempts.shift();
        }

        // Add new attempt
        attempts.push(now);

        // Check for brute force
        if (attempts.length >= this.options.failedLoginThreshold) {
            this.raiseAlert({
                type: 'brute_force',
                severity: 'high',
                ip: event.ip,
                attempts: attempts.length,
                timestamp: now
            });
        }
    }

    /**
     * Check for SQL injection attempts
     * @param {Object} event - Request event
     */
    async checkSQLInjection(event) {
        const sqlPatterns = [
            /(\b(select|insert|update|delete|drop|union)\b.*\b(from|into|where)\b)/i,
            /'.*--/,
            /;.*--/,
            /\/\*.*\*\//
        ];

        const payload = JSON.stringify(event.payload);
        for (const pattern of sqlPatterns) {
            if (pattern.test(payload)) {
                this.raiseAlert({
                    type: 'sql_injection',
                    severity: 'critical',
                    ip: event.ip,
                    pattern: pattern.toString(),
                    payload: payload.substring(0, 100),
                    timestamp: Date.now()
                });
                break;
            }
        }
    }

    /**
     * Check for XSS attempts
     * @param {Object} event - Request event
     */
    async checkXSS(event) {
        const xssPatterns = [
            /<script\b[^>]*>[\s\S]*?<\/script>/gi,
            /javascript:/gi,
            /on\w+="[^"]*"/gi,
            /data:.*,/gi
        ];

        const payload = JSON.stringify(event.payload);
        for (const pattern of xssPatterns) {
            if (pattern.test(payload)) {
                this.raiseAlert({
                    type: 'xss_attempt',
                    severity: 'high',
                    ip: event.ip,
                    pattern: pattern.toString(),
                    payload: payload.substring(0, 100),
                    timestamp: Date.now()
                });
                break;
            }
        }
    }

    /**
     * Check request rate for DoS attempts
     * @param {Object} event - Request event
     */
    async checkRequestRate(event) {
        if (!this.requestCounts.has(event.ip)) {
            this.requestCounts.set(event.ip, []);
        }

        const requests = this.requestCounts.get(event.ip);
        const now = Date.now();

        // Clean old requests
        while (requests.length && requests[0] < now - this.options.rateLimit.window) {
            requests.shift();
        }

        // Add new request
        requests.push(now);

        // Check rate limit
        if (requests.length > this.options.rateLimit.maxRequests) {
            this.raiseAlert({
                type: 'rate_limit_exceeded',
                severity: 'medium',
                ip: event.ip,
                requestCount: requests.length,
                window: this.options.rateLimit.window,
                timestamp: now
            });
        }
    }

    /**
     * Check for suspicious patterns
     * @param {Object} event - Request event
     */
    async checkSuspiciousPatterns(event) {
        const patterns = {
            directory_traversal: /\.\.\//,
            command_injection: /[;&|`]/,
            file_inclusion: /\b(include|require)\b/i,
            sensitive_files: /\.(env|config|password|key)$/i
        };

        const payload = JSON.stringify(event.payload);
        for (const [type, pattern] of Object.entries(patterns)) {
            if (pattern.test(payload)) {
                this.raiseAlert({
                    type: `suspicious_pattern_${type}`,
                    severity: 'high',
                    ip: event.ip,
                    pattern: pattern.toString(),
                    payload: payload.substring(0, 100),
                    timestamp: Date.now()
                });
            }
        }
    }

    /**
     * Update anomaly score for an IP
     * @param {string} ip - IP address
     * @param {number} risk - Risk score
     */
    updateAnomalyScore(ip, risk) {
        const currentScore = this.anomalyScores.get(ip) || 0;
        const newScore = (currentScore * 0.7) + (risk * 0.3); // Weighted average
        this.anomalyScores.set(ip, newScore);

        if (newScore > 0.8) {
            this.raiseAlert({
                type: 'high_anomaly_score',
                severity: 'high',
                ip: ip,
                score: newScore,
                timestamp: Date.now()
            });
        }
    }

    /**
     * Check for anomalous patterns in request
     * @param {Object} event - Request event
     * @returns {boolean} True if anomalous
     */
    async hasAnomalousPattern(event) {
        // Add your anomaly detection logic here
        return false;
    }

    /**
     * Raise security alert
     * @param {Object} alert - Alert details
     */
    raiseAlert(alert) {
        this.alerts.push(alert);
        this.emit('alert', alert);

        // Take immediate action for critical alerts
        if (alert.severity === 'critical') {
            this.takeDefensiveAction(alert);
        }
    }

    /**
     * Take defensive action against threat
     * @param {Object} alert - Alert that triggered action
     */
    async takeDefensiveAction(alert) {
        switch (alert.type) {
            case 'brute_force':
            case 'sql_injection':
            case 'xss_attempt':
                this.options.suspiciousIPs.add(alert.ip);
                this.emit('ip_blocked', alert.ip);
                break;
            
            case 'rate_limit_exceeded':
                // Implement rate limiting
                break;

            case 'high_anomaly_score':
                // Implement additional monitoring
                break;
        }
    }

    /**
     * Log security event for analysis
     * @param {Object} event - Event to log
     */
    async logSecurityEvent(event) {
        // Implement your logging logic here
        this.emit('security_log', {
            ...event,
            timestamp: Date.now()
        });
    }

    /**
     * Start security monitoring
     */
    startMonitoring() {
        setInterval(() => {
            this.cleanupOldData();
        }, this.options.scanInterval);
    }

    /**
     * Clean up old monitoring data
     */
    cleanupOldData() {
        const now = Date.now();

        // Clean up old login attempts
        for (const [ip, attempts] of this.loginAttempts.entries()) {
            const filtered = attempts.filter(time => time > now - this.options.bruteForceWindow);
            if (filtered.length === 0) {
                this.loginAttempts.delete(ip);
            } else {
                this.loginAttempts.set(ip, filtered);
            }
        }

        // Clean up old request counts
        for (const [ip, requests] of this.requestCounts.entries()) {
            const filtered = requests.filter(time => time > now - this.options.rateLimit.window);
            if (filtered.length === 0) {
                this.requestCounts.delete(ip);
            } else {
                this.requestCounts.set(ip, filtered);
            }
        }

        // Clean up old alerts
        this.alerts = this.alerts.filter(alert => 
            alert.timestamp > now - 86400000 // Keep last 24 hours
        );
    }

    /**
     * Get security metrics
     * @returns {Object} Security metrics
     */
    getMetrics() {
        return {
            totalAlerts: this.alerts.length,
            alertsByType: this.getAlertsByType(),
            suspiciousIPs: Array.from(this.options.suspiciousIPs),
            highRiskIPs: this.getHighRiskIPs(),
            anomalyScores: Object.fromEntries(this.anomalyScores)
        };
    }

    /**
     * Get alerts grouped by type
     * @returns {Object} Alerts by type
     */
    getAlertsByType() {
        return this.alerts.reduce((acc, alert) => {
            acc[alert.type] = (acc[alert.type] || 0) + 1;
            return acc;
        }, {});
    }

    /**
     * Get high risk IPs
     * @returns {string[]} High risk IP addresses
     */
    getHighRiskIPs() {
        return Array.from(this.anomalyScores.entries())
            .filter(([_, score]) => score > 0.8)
            .map(([ip]) => ip);
    }
}

module.exports = new SecurityMonitor();