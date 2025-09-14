const express = require('express');
const config = require('../config/env');

const router = express.Router();

/**
 * Health Check Endpoint
 * Returns basic system health information
 */
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: config.app.environment,
    version: config.app.version,
    memory: {
      used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + ' MB',
      total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024) + ' MB',
    },
  });
});

/**
 * Ready Check Endpoint  
 * Returns detailed system readiness including database connections
 */
router.get('/ready', async (req, res) => {
  const health = {
    status: 'ready',
    timestamp: new Date().toISOString(),
    services: {
      api: 'up',
      database: 'checking',
      privacy: 'checking',
    },
  };

  try {
    // Check database connections
    const databaseConfig = require('../config/database');
    if (databaseConfig.isConnected) {
      const dbHealth = await databaseConfig.healthCheck();
      health.services.database = {
        local: dbHealth.local.status,
        supabase: dbHealth.supabase.status
      };
      health.services.privacy = 'up';
    } else {
      health.services.database = 'not_initialized';
      health.services.privacy = 'not_initialized';
    }

    // Determine overall status
    const allServices = Object.values(health.services);
    const hasErrors = allServices.some(service => 
      typeof service === 'string' ? 
        service.includes('error') || service.includes('down') :
        service.local?.includes('error') || service.supabase?.includes('error')
    );

    if (hasErrors) {
      health.status = 'degraded';
      res.status(200).json(health);
    } else {
      res.status(200).json(health);
    }
  } catch (error) {
    health.status = 'not ready';
    health.error = error.message;
    health.services.database = 'error';
    
    res.status(503).json(health);
  }
});

/**
 * System Information Endpoint
 * Returns detailed system information (development only)
 */
if (config.app.isDevelopment) {
  router.get('/info', (req, res) => {
    res.json({
      app: {
        name: config.app.name,
        version: config.app.version,
        environment: config.app.environment,
        node_version: process.version,
        platform: process.platform,
        arch: process.arch,
      },
      config: {
        database: {
          sqlite_path: config.database.sqlite.path,
          supabase_configured: !!config.database.supabase.url,
        },
        auth: {
          jwt_expires_in: config.auth.jwtExpiresIn,
        },
        rate_limit: config.rateLimit,
      },
      process: {
        pid: process.pid,
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        cpu_usage: process.cpuUsage(),
      },
    });
  });
}

module.exports = router;