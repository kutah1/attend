const { createConnection, getConnectionManager } = require('typeorm');
const { BetterSqlite3Driver } = require('typeorm/driver/better-sqlite3/BetterSqlite3Driver');
const debug = require('debug')('attendance:local-database');
const path = require('path');
const { SystemError } = require('../utils/errors');

// Import all entities
const School = require('../entities/School');
const Student = require('../entities/Student');
const Attendance = require('../entities/Attendance');
const Class = require('../entities/Class');
const Key = require('../entities/Key');
const Outbox = require('../entities/Outbox');
const SyncMetadata = require('../entities/SyncMetadata');
const AuditLog = require('../entities/AuditLog');
const Version = require('../entities/Version');

/**
 * Manages the connection to the local SQLite database using TypeORM.
 * This class is responsible for establishing the connection, running migrations,
 * and providing access to the TypeORM connection object.
 */
class LocalDatabase {
  constructor(config) {
    if (!config || !config.dbPath) {
        throw new SystemError('Database configuration with dbPath is required.', 'DB_CONFIG_MISSING');
    }
    this.dbPath = config.dbPath;
    this.connectionName = 'default';
    this.config = config;
  }

  /**
   * Initializes the database connection, runs migrations, and ensures the schema is up-to-date.
   * @returns {Promise<import('typeorm').Connection>} The TypeORM connection object.
   */
  async initialize() {
    debug(`Initializing database connection to: ${this.dbPath}`);
    const connectionManager = getConnectionManager();

    if (connectionManager.has(this.connectionName)) {
      const connection = connectionManager.get(this.connectionName);
      if (!connection.isConnected) {
        await connection.connect();
      }
      debug('Reusing existing database connection.');
      return connection;
    }

    try {
      const connection = await createConnection({
        name: this.connectionName,
        type: 'better-sqlite3',
        database: this.dbPath,
        entities: [
            School,
            Student,
            Attendance,
            Class,
            Key,
            Outbox,
            SyncMetadata,
            AuditLog,
            Version
        ],
        migrations: [path.join(__dirname, '/migrations/*.js')],
        cli: {
            migrationsDir: 'src/models/migrations'
        },
        driver: BetterSqlite3Driver,
        synchronize: false, // Migrations should handle schema changes
        logging: this.config.enableSqlLogging ? ['query', 'error'] : ['error'],
      });

      debug('Database connection created. Running migrations...');
      await connection.runMigrations();
      debug('✓ Migrations completed successfully.');

      // Enable WAL mode for better concurrency
      await connection.query('PRAGMA journal_mode = WAL;');
      await connection.query('PRAGMA foreign_keys = ON;');
      debug('✓ WAL mode and foreign keys enabled.');

      debug('✓ Database initialized successfully.');
      return connection;
    } catch (error) {
      debug('❌ Database initialization failed:', error);
      throw new SystemError(`Failed to initialize database: ${error.message}`, 'DB_INIT_FAILED', { originalError: error });
    }
  }

  /**
   * Closes the database connection.
   */
  async close() {
    const connectionManager = getConnectionManager();
    if (connectionManager.has(this.connectionName)) {
      const connection = connectionManager.get(this.connectionName);
      if (connection.isConnected) {
        await connection.close();
        debug('Database connection closed.');
      }
    }
  }

  /**
   * Performs a health check on the database.
   * @returns {Promise<object>} A health check status object.
   */
  async healthCheck() {
    try {
      const connection = getConnectionManager().get(this.connectionName);
      if (!connection || !connection.isConnected) {
        throw new Error('Database is not connected.');
      }
      
      // A simple query to check if the database is responsive.
      await connection.query('SELECT 1');

      // Check for foreign key integrity.
      const fkErrors = await connection.query('PRAGMA foreign_key_check;');
      if (fkErrors.length > 0) {
          return {
              status: 'unhealthy',
              details: 'Foreign key constraint violations detected.',
              errors: fkErrors,
          };
      }

      return { status: 'healthy', details: 'Database connection is active and responsive.' };
    } catch (error) {
      debug('Database health check failed:', error);
      return {
        status: 'unhealthy',
        details: `Health check failed: ${error.message}`,
        error,
      };
    }
  }
}

module.exports = LocalDatabase;