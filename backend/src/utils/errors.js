/**
 * Custom error types for the application
 */

class ApplicationError extends Error {
    constructor(message, code, details = {}) {
        super(message);
        this.name = this.constructor.name;
        this.code = code;
        this.details = details;
        this.timestamp = new Date().toISOString();
        Error.captureStackTrace(this, this.constructor);
    }

    toJSON() {
        return {
            error: this.name,
            message: this.message,
            code: this.code,
            details: this.details,
            timestamp: this.timestamp
        };
    }
}

class ValidationError extends ApplicationError {
    constructor(message, details = {}) {
        super(message, 'VALIDATION_ERROR', details);
    }
}

class AuthenticationError extends ApplicationError {
    constructor(message, details = {}) {
        super(message, 'AUTH_ERROR', details);
    }
}

class AuthorizationError extends ApplicationError {
    constructor(message, details = {}) {
        super(message, 'FORBIDDEN', details);
    }
}

class DatabaseError extends ApplicationError {
    constructor(message, details = {}) {
        super(message, 'DB_ERROR', details);
    }
}

class SyncError extends ApplicationError {
    constructor(message, details = {}) {
        super(message, 'SYNC_ERROR', details);
    }
}

class PrivacyError extends ApplicationError {
    constructor(message, details = {}) {
        super(message, 'PRIVACY_ERROR', details);
    }
}

class ConfigurationError extends ApplicationError {
    constructor(message, details = {}) {
        super(message, 'CONFIG_ERROR', details);
    }
}

class NetworkError extends ApplicationError {
    constructor(message, details = {}) {
        super(message, 'NETWORK_ERROR', details);
    }
}

module.exports = {
    ApplicationError,
    ValidationError,
    AuthenticationError,
    AuthorizationError,
    DatabaseError,
    SyncError,
    PrivacyError,
    ConfigurationError,
    NetworkError
};