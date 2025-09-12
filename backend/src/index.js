const express = require('express');
const path = require('path');
const config = require('./config');

// Import middleware
const { 
  cors, 
  helmet, 
  validateRequest, 
  requestLogger, 
  errorHandler, 
  healthCheck,
  apiRateLimit
} = require('./middleware/security');

// Import metrics middleware
const { metricsMiddleware } = require('./middleware/metricsMiddleware');

// Import privacy-aware tracing middleware
const { createTracingMiddleware, tracer } = require('./middleware/privacyAwareTracingMiddleware');

// Import routes
const adminRoutes = require('./routes/admin');
const schoolRoutes = require('./routes/school');
const rosterRoutes = require('./routes/roster');
const attendanceRoutes = require('./routes/attendance');
const systemRoutes = require('./routes/system');
const versioningRoutes = require('./routes/versioning');

/**
 * Main Express application for attendance backend
 * Provides REST API for sync operations and admin management
 */
const app = express();

// Trust proxy for accurate IP addresses behind reverse proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet);
app.use(cors);

// Initialize distributed tracing
app.use(createTracingMiddleware({
  ignorePaths: ['/health', '/api/health']
}));

// Request parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request validation and logging
app.use(validateRequest);
app.use(requestLogger);

// Health check endpoint (no auth required)
app.get('/health', healthCheck);
app.get('/api/health', healthCheck);

// API routes with rate limiting
app.use('/api', apiRateLimit);

// Mount route handlers
// System routes are mounted first and are not protected by the global lock
app.use('/api/system', systemRoutes);

// All other API routes are protected by the database lock check
app.use('/api/admin', systemRoutes.checkLock, adminRoutes);
app.use('/api/school', systemRoutes.checkLock, schoolRoutes);
app.use('/api/admin', systemRoutes.checkLock, rosterRoutes); // Mount roster routes under admin
app.use('/api/attendance', systemRoutes.checkLock, attendanceRoutes);
app.use('/api/versioning', systemRoutes.checkLock, versioningRoutes); // Mount versioning routes

// API documentation endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'Attendance Backend API',
    version: '1.0.0',
    environment: config.NODE_ENV,
    endpoints: {
      admin: {
        baseUrl: '/api/admin',
        description: 'Admin operations for managing schools and users',
        endpoints: [
          'GET /schools - List all schools with usage stats',
          'GET /schools/:id - Get specific school details',
          'POST /schools - Create new school',
          'PUT /schools/:id - Update school status',
          'POST /schools/:id/extend-trial - Extend school trial',
          'POST /schools/:id/admin - Create admin user for school',
          'GET /stats - Get system statistics',
          'GET /test-connection - Test Supabase connection'
        ]
      },
      school: {
        baseUrl: '/api/school',
        description: 'School-specific operations (requires authentication)',
        endpoints: [
          'POST /sync - Start sync process',
          'GET /sync/status - Get sync status',
          'GET /stats - Get local database stats',
          'POST /attendance - Mark attendance records',
          'GET /attendance/recent - Get recent attendance',
          'GET /students/by-class/:token - Get students by class',
          'GET /classes - Get all classes'
        ]
      },
      versioning: {
        baseUrl: '/api/versioning',
        description: 'Version control and conflict resolution endpoints',
        endpoints: [
          'PUT /:table/:id - Update record with conflict detection',
          'GET /:table/:id/version - Get current version of a record',
          'GET /:table/:id/history - Get version history of a record'
        ]
      }
    },
    authentication: 'Bearer token required for /api/school endpoints',
    documentation: 'See README.md for detailed API documentation'
  });
});

// Handle 404 for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    error: 'API endpoint not found',
    code: 'ENDPOINT_NOT_FOUND',
    path: req.path,
    method: req.method
  });
});

// Serve static files in production (frontend build)
if (config.NODE_ENV === 'production') {
  const staticPath = path.join(__dirname, '..', 'public');
  app.use(express.static(staticPath));
  
  // Serve React app for non-API routes
  app.get('*', (req, res) => {
    res.sendFile(path.join(staticPath, 'index.html'));
  });
} else {
  // Development - redirect root to API docs
  app.get('/', (req, res) => {
    res.redirect('/api');
  });
}

// Global error handler (must be last)
app.use(errorHandler);

/**
 * Start server
 */
const startServer = async () => {
  try {
    // Initialize the Privacy Engine Manager
    const privacyEngineManager = require('./services/privacyEngineManager');
    await privacyEngineManager.initialize();

    // Initialize Local Metrics Manager
    const metricsManager = require('./services/LocalMetricsManager');
    await metricsManager.initialize();

    // Add metrics middleware
    app.use(metricsMiddleware({
      ignorePaths: ['/health', '/api/health']
    }));
    
    // Initialize privacy-aware tracing with existing Supabase client
    const { supabase } = require('./services/SupabaseService');
    tracer.setSupabaseClient(supabase);

    const port = config.PORT;
    
    const server = app.listen(port, () => {
      console.log('🚀 Attendance Backend Server Started');
      console.log('═'.repeat(50));
      console.log(`📍 Environment: ${config.NODE_ENV}`);
      console.log(`🌐 Server URL: http://localhost:${port}`);
      console.log(`📋 API Documentation: http://localhost:${port}/api`);
      console.log(`❤️  Health Check: http://localhost:${port}/health`);
      console.log('═'.repeat(50));
      
      if (config.NODE_ENV === 'development') {
        console.log('💡 Development Tips:');
        console.log('  • Use /api/admin for school management');
        console.log('  • Use /api/school for authenticated operations');
        console.log('  • Check /health for server status');
        console.log('  • Use CLI: npm run cli init');
      }
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal) => {
      console.log(`\n📴 Received ${signal}, shutting down gracefully...`);
      
      try {
        // Attempt to auto-lock the database before shutting down
        await privacyEngineManager.emergencyLock();
      } catch (lockError) {
        console.error('🚨 CRITICAL: Emergency lock failed during shutdown!', lockError);
        // We still want to attempt to shut down, so we don't hang the process.
      }

      server.close((err) => {
        if (err) {
          console.error('❌ Error during server shutdown:', err);
          process.exit(1);
        }
        
        console.log('✅ Server closed successfully');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      console.error('❌ Unhandled Promise Rejection:', reason);
      console.error('Promise:', promise);
      // Don't exit in development
      if (config.NODE_ENV === 'production') {
        process.exit(1);
      }
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      console.error('❌ Uncaught Exception:', error);
      process.exit(1);
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// Start server if this file is run directly
if (require.main === module) {
  startServer();
}

module.exports = app;
