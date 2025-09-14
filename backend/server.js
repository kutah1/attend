require('dotenv').config();
const app = require('./src/app');
const logger = require('./src/utils/logger');
const databaseConfig = require('./src/config/database');

const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || 'localhost';

// Initialize database connections
async function initializeServices() {
  try {
    logger.info('Initializing backend services...');
    
    // Initialize database connections
    await databaseConfig.initialize();
    
    logger.info('All services initialized successfully');
    return true;
  } catch (error) {
    logger.error('Failed to initialize services', {
      error: error.message,
      stack: error.stack
    });
    return false;
  }
}

// Start server with services
async function startServer() {
  // Initialize services first
  const servicesReady = await initializeServices();
  
  if (!servicesReady) {
    logger.error('Services failed to initialize, exiting...');
    process.exit(1);
  }

  // Start HTTP server
  const server = app.listen(PORT, HOST, () => {
    logger.info('🚀 Attendance System API Server Started', {
      host: HOST,
      port: PORT,
      environment: process.env.NODE_ENV || 'development',
      nodeVersion: process.version,
      pid: process.pid
    });
    
    // Store server reference for graceful shutdown
    app.set('server', server);
  });

  // Handle server errors
  server.on('error', (error) => {
    if (error.syscall !== 'listen') {
      throw error;
    }

    const bind = typeof PORT === 'string' ? 'Pipe ' + PORT : 'Port ' + PORT;

    switch (error.code) {
      case 'EACCES':
        logger.error(`❌ ${bind} requires elevated privileges`);
        process.exit(1);
        break;
      case 'EADDRINUSE':
        logger.error(`❌ ${bind} is already in use`);
        process.exit(1);
        break;
      default:
        throw error;
    }
  });

  return server;
}

// Graceful shutdown handler
async function gracefulShutdown(signal) {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);
  
  try {
    // Close database connections
    await databaseConfig.close();
    
    // Close HTTP server
    const server = app.get('server');
    if (server) {
      server.close(() => {
        logger.info('HTTP server closed.');
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  } catch (error) {
    logger.error('Error during graceful shutdown', {
      error: error.message
    });
    process.exit(1);
  }
}

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start the server
startServer().catch((error) => {
  logger.error('Failed to start server', {
    error: error.message,
    stack: error.stack
  });
  process.exit(1);
});

module.exports = startServer;