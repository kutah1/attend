/**
 * Environment Configuration Module
 * Validates and provides typed access to environment variables
 */

require('dotenv').config();

// Validation helper
function requireEnv(key, defaultValue = null) {
  const value = process.env[key] || defaultValue;
  if (value === null) {
    throw new Error(`Environment variable ${key} is required but not set`);
  }
  return value;
}

// Development/Production environment check
const isDevelopment = process.env.NODE_ENV !== 'production';
const isTest = process.env.NODE_ENV === 'test';

const config = {
  // App Configuration
  app: {
    name: 'Attendance System API',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    host: process.env.HOST || 'localhost',
    port: parseInt(process.env.PORT) || 3001,
    isDevelopment,
    isProduction: !isDevelopment && !isTest,
    isTest,
  },

  // Database Configuration
  database: {
    sqlite: {
      path: process.env.LOCAL_DB_PATH || './data/local.db',
      encryptedPath: process.env.SQLITE_ENCRYPTED_PATH || './data/local.db.encrypted',
    },
    supabase: {
      url: process.env.SUPABASE_URL || '',
      anonKey: process.env.SUPABASE_ANON_KEY || '',
      serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    },
  },

  // Authentication Configuration
  auth: {
    jwtSecret: requireEnv('JWT_SECRET', isDevelopment ? 'attendance-system-super-secret-key-for-development-2025' : null),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    saltRounds: parseInt(process.env.SALT_ROUNDS) || 12,
  },

  // Privacy Engine Configuration
  privacy: {
    saltFilePath: process.env.SALT_FILE_PATH || './data/salt.txt',
    encryptionKey: requireEnv('ENCRYPTION_KEY', isDevelopment ? 'dev-encryption-key' : null),
  },

  // Rate Limiting Configuration
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || (isDevelopment ? 1000 : 100),
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
    format: process.env.LOG_FORMAT || (isDevelopment ? 'dev' : 'combined'),
  },

  // File Upload Configuration
  upload: {
    maxFileSize: process.env.MAX_FILE_SIZE || '10mb',
    allowedTypes: (process.env.ALLOWED_FILE_TYPES || 'csv,xlsx,xls').split(','),
  },

  // Sync Configuration
  sync: {
    batchSize: parseInt(process.env.SYNC_BATCH_SIZE) || 500,
    maxRetryAttempts: parseInt(process.env.MAX_RETRY_ATTEMPTS) || 5,
    intervalMs: parseInt(process.env.SYNC_INTERVAL_MS) || 30000,
  },
};

// Validation in production
if (config.app.isProduction) {
  const required = [
    'SUPABASE_URL',
    'SUPABASE_ANON_KEY', 
    'SUPABASE_SERVICE_ROLE_KEY',
    'JWT_SECRET',
    'ENCRYPTION_KEY'
  ];
  
  for (const key of required) {
    if (!process.env[key]) {
      throw new Error(`Production environment variable ${key} is required but not set`);
    }
  }
}

module.exports = config;