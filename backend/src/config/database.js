/**
 * Database Configuration Module
 * Handles TypeORM connections for both local SQLite and cloud Supabase
 */

const { DataSource } = require('typeorm');
const { createClient } = require('@supabase/supabase-js');
const config = require('./env');
const logger = require('../utils/logger');

// Import entities
const Student = require('../entities/Student');
const Class = require('../entities/Class');
const Attendance = require('../entities/Attendance');
const User = require('../entities/User');
const path = require('path');
const fs = require('fs-extra');

class DatabaseConfig {
  constructor() {
    this.localDataSource = null;
    this.supabaseClient = null;
    this.isConnected = false;
  }

  /**
   * Initialize local SQLite database with TypeORM
   */
  async initializeLocalDatabase() {
    try {
      // Ensure data directory exists
      const dataDir = path.dirname(config.database.sqlite.path);
      await fs.ensureDir(dataDir);

      // Create TypeORM DataSource for SQLite
      this.localDataSource = new DataSource({
        type: 'sqlite',
        database: config.database.sqlite.path,
        entities: [Student, Class, Attendance, User],
        synchronize: config.app.isDevelopment, // Auto-sync schema in development
        logging: config.app.isDevelopment ? ['error', 'warn'] : false,
        migrations: [path.join(__dirname, '../../migrations/*.js')],
        migrationsRun: true,
      });

      // Initialize the connection
      await this.localDataSource.initialize();
      
      // Ensure initial headteacher exists
      const userRepository = this.localDataSource.getRepository(User);
      const headteacher = await userRepository.findOne({
        where: { email: 'headteacher@school.edu' }
      });

      if (!headteacher) {
        // Create initial headteacher
        const bcrypt = require('bcryptjs');
        const hashedPassword = await bcrypt.hash('Password123!', 10);
        
        const newHeadteacher = userRepository.create({
          email: 'headteacher@school.edu',
          full_name: 'Head Teacher',
          password_hash: hashedPassword,
          role: 'headteacher',
          is_active: true
        });

        await userRepository.save(newHeadteacher);
        logger.info('Created initial headteacher account', {
          email: newHeadteacher.email
        });
      }

      logger.info('Local SQLite database connected successfully', {
        database: config.database.sqlite.path,
        entities: this.localDataSource.entityMetadatas.length
      });

      return this.localDataSource;
    } catch (error) {
      logger.error('Failed to connect to local SQLite database', {
        error: error.message,
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Initialize Supabase client for cloud operations
   */
  initializeSupabaseClient() {
    try {
      if (!config.database.supabase.url || !config.database.supabase.anonKey) {
        logger.warn('Supabase configuration missing, skipping cloud database setup');
        return null;
      }

      this.supabaseClient = createClient(
        config.database.supabase.url,
        config.database.supabase.anonKey,
        {
          auth: {
            autoRefreshToken: true,
            persistSession: false // We handle auth via JWT
          },
          global: {
            headers: {
              'x-application-name': 'attendance-system'
            }
          }
        }
      );

      logger.info('Supabase client initialized successfully', {
        url: config.database.supabase.url
      });

      return this.supabaseClient;
    } catch (error) {
      logger.error('Failed to initialize Supabase client', {
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Initialize both database connections
   */
  async initialize() {
    try {
      logger.info('Initializing database connections...');

      // Initialize local database
      await this.initializeLocalDatabase();

      // Initialize Supabase client
      this.initializeSupabaseClient();

      this.isConnected = true;
      logger.info('All database connections initialized successfully');

      return {
        local: this.localDataSource,
        supabase: this.supabaseClient
      };
    } catch (error) {
      logger.error('Database initialization failed', {
        error: error.message,
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Get local database connection
   */
  getLocalConnection() {
    if (!this.localDataSource || !this.localDataSource.isInitialized) {
      throw new Error('Local database not initialized');
    }
    return this.localDataSource;
  }

  /**
   * Get Supabase client
   */
  getSupabaseClient() {
    if (!this.supabaseClient) {
      throw new Error('Supabase client not initialized');
    }
    return this.supabaseClient;
  }

  /**
   * Health check for database connections
   */
  async healthCheck() {
    const health = {
      local: { status: 'unknown', error: null },
      supabase: { status: 'unknown', error: null }
    };

    // Check local database
    try {
      if (this.localDataSource && this.localDataSource.isInitialized) {
        await this.localDataSource.query('SELECT 1 as test');
        health.local.status = 'connected';
      } else {
        health.local.status = 'disconnected';
        health.local.error = 'Not initialized';
      }
    } catch (error) {
      health.local.status = 'error';
      health.local.error = error.message;
    }

    // Check Supabase connection
    try {
      if (this.supabaseClient) {
        const { data, error } = await this.supabaseClient
          .from('schools')
          .select('school_id')
          .limit(1);
        
        if (error) {
          health.supabase.status = 'error';
          health.supabase.error = error.message;
        } else {
          health.supabase.status = 'connected';
        }
      } else {
        health.supabase.status = 'not_configured';
      }
    } catch (error) {
      health.supabase.status = 'error';
      health.supabase.error = error.message;
    }

    return health;
  }

  /**
   * Close all database connections
   */
  async close() {
    try {
      if (this.localDataSource && this.localDataSource.isInitialized) {
        await this.localDataSource.destroy();
        logger.info('Local database connection closed');
      }

      this.isConnected = false;
      logger.info('All database connections closed');
    } catch (error) {
      logger.error('Error closing database connections', {
        error: error.message
      });
      throw error;
    }
  }
}

// Create singleton instance
const databaseConfig = new DatabaseConfig();

module.exports = databaseConfig;