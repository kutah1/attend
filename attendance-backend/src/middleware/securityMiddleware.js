const securityMonitor = require('../security/securityMonitor');

/**
 * Security monitoring middleware
 */
function securityMiddleware(req, res, next) {
    // Create security event
    const event = {
        type: 'request',
        method: req.method,
        path: req.path,
        ip: req.ip,
        headers: req.headers,
        query: req.query,
        payload: req.body,
        payloadSize: req.get('content-length'),
        timestamp: Date.now(),
        userId: req.user ? req.user.id : null,
        sessionId: req.sessionID
    };

    // Monitor event asynchronously
    securityMonitor.monitorEvent(event).catch(error => {
        console.error('Security monitoring error:', error);
    });

    // Check if IP is blocked
    if (securityMonitor.options.suspiciousIPs.has(req.ip)) {
        return res.status(403).json({
            error: 'Access denied',
            message: 'Your IP has been blocked due to suspicious activity'
        });
    }

    // Add security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Content-Security-Policy', "default-src 'self'");

    // Listen for response finish
    res.on('finish', () => {
        // Log response event
        securityMonitor.monitorEvent({
            ...event,
            type: 'response',
            statusCode: res.statusCode,
            responseTime: Date.now() - event.timestamp
        }).catch(console.error);
    });

    next();
}

// Export middleware
module.exports = securityMiddleware;