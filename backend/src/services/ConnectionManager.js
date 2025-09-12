const { createConnection, getConnectionManager } = require('typeorm');
const debug = require('debug')('attendance:connection-manager');

/**
 * Manages a singleton database connection using TypeORM, simplified for better-sqlite3.
 */
class ConnectionManager {
  constructor(config) {
    this.config = config;
    this.connection = null;
    this.isConnecting = false;
  }

  /**
   * Get the active database connection. If it doesn't exist, create it.
   * This method ensures only one connection attempt happens at a time.
   * @returns {Promise<import('typeorm').Connection>} The TypeORM connection object.
   */
  async getConnection() {
    if (this.connection && this.connection.isConnected) {
      return this.connection;
    }

    if (this.isConnecting) {
      // If a connection is already in progress, wait for it to complete.
      return new Promise((resolve, reject) => {
        const checkConnection = () => {
          if (this.connection && this.connection.isConnected) {
            resolve(this.connection);
          } else if (!this.isConnecting) {
            // The previous attempt failed.
            reject(new Error('Failed to establish database connection.'));
          } else {
            setTimeout(checkConnection, 100); // Check again shortly.
          }
        };
        checkConnection();
      });
    }

    this.isConnecting = true;
    debug('No active connection. Creating a new one...');

    try {
      const connectionManager = getConnectionManager();
      if (connectionManager.has('default')) {
        this.connection = connectionManager.get('default');
        if (!this.connection.isConnected) {
          await this.connection.connect();
          debug('Reconnected to existing default database connection.');
        }
      } else {
        const connectionOptions = {
          name: 'default',
          type: 'better-sqlite3',
          database: this.config.database.path,
          synchronize: false, // Never use true in production
          logging: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
          entities: [
              // e.g., 'src/entities/**/*.js'
          ],
          migrations: [
              // e.g., 'src/migrations/**/*.js'
          ],
        };
        this.connection = await createConnection(connectionOptions);
      }
      
      debug(`✓ Database connection established successfully.`);
      this.isConnecting = false;
      return this.connection;
    } catch (error) {
      this.isConnecting = false;
      this.connection = null; // Ensure we don't hold a broken connection object.
      debug('Failed to create or connect to the database:', error);
      throw error; // Re-throw for the application to handle.
    }
  }

  /**
   * Gracefully close the database connection.
   */
  async shutdown() {
    if (this.connection && this.connection.isConnected) {
      debug('Closing database connection...');
      await this.connection.close();
      this.connection = null;
      debug('Database connection closed.');
    }
  }

  /**
   * Get connection statistics (simplified for better-sqlite3).
   */
  getStats() {
    const isConnected = this.connection ? this.connection.isConnected : false;
    return {
      isConnected,
      driver: 'better-sqlite3',
    };
  }
}

module.exports = ConnectionManager;