const path = require('path');
require('dotenv').config();

/**
 * Application configuration with validation and debugging capabilities
 * Centralizes all environment variables with proper error handling
 */
const config = {
  // Environment
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT) || 3001,
  
  // Supabase Configuration
  supabase: {
    url: process.env.SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  },
  
  // Local Database Paths
  database: {
    localDbPath: process.env.LOCAL_DB_PATH || './data/local.db',
    saltFilePath: process.env.SALT_FILE_PATH || './data/salt.txt',
  },
  
  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || 'your-jwt-secret-change-in-production',
    expiresIn: '24h',
  },
  
  // Sync Configuration
  sync: {
    batchSize: parseInt(process.env.SYNC_BATCH_SIZE) || 500,
    maxRetryAttempts: parseInt(process.env.MAX_RETRY_ATTEMPTS) || 5,
    intervalMs: parseInt(process.env.SYNC_INTERVAL_MS) || 30000,
    backoffMultiplier: 2,
    maxBackoffMs: 300000, // 5 minutes
  },
  
  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000, // 15 minutes
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  },
  
  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
  
  // Security
  security: {
    saltLength: 32, // bytes
    hashAlgorithm: 'sha256',
    filePermissions: 0o600,
  },
  
  // CSV Import Configuration
  csv: {
    maxFileSize: 10 * 1024 * 1024, // 10MB
    allowedColumns: ['local_id', 'full_name', 'class_name', 'status', 'effective_from', 'effective_to'],
    requiredColumns: ['local_id', 'full_name', 'class_name'],
  }
};

/**
 * Validate required configuration values
 * Throws descriptive errors for missing critical config
 */
function validateConfig() {
  const errors = [];
  
  // Check critical Supabase config
  if (!config.supabase.url) {
    errors.push('SUPABASE_URL is required');
  }
  
  if (!config.supabase.anonKey) {
    errors.push('SUPABASE_ANON_KEY is required');
  }
  
  if (!config.supabase.serviceRoleKey) {
    errors.push('SUPABASE_SERVICE_ROLE_KEY is required');
  }
  
  // Validate sync configuration
  if (config.sync.batchSize < 1 || config.sync.batchSize > 1000) {
    errors.push('SYNC_BATCH_SIZE must be between 1 and 1000');
  }
  
  if (config.sync.maxRetryAttempts < 1 || config.sync.maxRetryAttempts > 10) {
    errors.push('MAX_RETRY_ATTEMPTS must be between 1 and 10');
  }
  
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }
}

/**
 * Debug helper to log sanitized configuration (no secrets)
 */
function logConfig() {
  if (config.NODE_ENV === 'development') {
    console.log('Configuration loaded:', {
      NODE_ENV: config.NODE_ENV,
      PORT: config.PORT,
      supabase: {
        url: config.supabase.url ? 'SET' : 'MISSING',
        anonKey: config.supabase.anonKey ? 'SET' : 'MISSING',
        serviceRoleKey: config.supabase.serviceRoleKey ? 'SET' : 'MISSING',
      },
      database: config.database,
      sync: config.sync,
      rateLimit: config.rateLimit,
    });
  }
}

// Validate on module load
validateConfig();
logConfig();

module.exports = config;
