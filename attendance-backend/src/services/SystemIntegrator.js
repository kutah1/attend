const debug = require('debug')('attendance:system-integrator');
const ConnectionManager = require('./ConnectionManager');
const ConnectionMonitor = require('../monitoring/ConnectionMonitor');
const TransactionManager = require('./TransactionManager');
const HealthMonitorService = require('../monitoring/HealthMonitorService');
const SyncService = require('./SyncService');
const { SystemError } = require('../utils/errors');

/**
 * Central system integrator that manages the lifecycle of all core services,
 * ensuring proper initialization, communication, and graceful shutdown.
 * This class acts as a dependency injection container and event bus.
 */
class SystemIntegrator {
  constructor(config, privacyEngine) {
    if (!config || !privacyEngine) {
        throw new SystemError('Config and PrivacyEngine are required for SystemIntegrator.', 'SYS_INTEGRATOR_CONFIG_MISSING');
    }
    this.config = config;
    this.privacyEngine = privacyEngine;
    this.services = new Map();
    this.isInitialized = false;
    this._initPromise = null;
  }

  /**
   * Initializes all system services in the correct order.
   * This method is idempotent and will only run the initialization once.
   */
  async initialize() {
    if (this._initPromise) {
      return this._initPromise;
    }

    this._initPromise = (async () => {
      if (this.isInitialized) {
        return;
      }
      try {
        debug('Initializing system services...');

        // 1. Core Database & Connection Services
        const connectionManager = new ConnectionManager(this.config);
        this.registerService('connectionManager', connectionManager);

        const monitor = new ConnectionMonitor(connectionManager);
        this.registerService('monitor', monitor);

        const transactionManager = new TransactionManager(connectionManager);
        this.registerService('transactionManager', transactionManager);

        // 2. Sync Service (depends on Privacy Engine)
        const syncService = new SyncService(this.privacyEngine, this.config);
        this.registerService('syncService', syncService);

        // 3. Health Monitoring (depends on other services)
        const healthMonitor = new HealthMonitorService(
          this.privacyEngine,
          syncService,
          connectionManager
        );
        this.registerService('healthMonitor', healthMonitor);

        // 4. Setup event listeners between services
        this._setupEventHandlers();

        // 5. Start background monitoring
        healthMonitor.start();

        this.isInitialized = true;
        debug('✅ System services initialized successfully.');

      } catch (error) {
        debug('❌ Failed to initialize system services:', error);
        await this.cleanup(); // Attempt to clean up on failed initialization
        this._initPromise = null; // Allow re-initialization attempt
        this.isInitialized = false;
        throw new SystemError(`System initialization failed: ${error.message}`, 'SYS_INIT_FAILED', { originalError: error });
      }
    })();

    return this._initPromise;
  }

  /**
   * Registers a service instance and adds it to the services map.
   * @param {string} name - The name of the service.
   * @param {object} instance - The service instance.
   */
  registerService(name, instance) {
    debug(`Registering service: ${name}`);
    this.services.set(name, instance);
  }

  /**
   * Sets up system-wide event handlers to enable communication between decoupled services.
   */
  _setupEventHandlers() {
    const monitor = this.getService('monitor');
    const healthMonitor = this.getService('healthMonitor');

    // Connection monitoring events
    monitor.on('error', (error) => {
      debug('Connection error detected, reporting to health monitor.');
      healthMonitor.reportError('database', error);
    });

    monitor.on('reconnect', () => {
        debug('Connection re-established, reporting to health monitor.');
        healthMonitor.reportRecovery('database');
    });

    // Health status change events
    healthMonitor.on('statusChange', ({ component, newStatus, oldStatus }) => {
      debug(`Health status changed for ${component}: ${oldStatus} -> ${newStatus}`);
      if (newStatus === 'critical') {
        this._handleCriticalStatus(component);
      }
    });
    debug('Event handlers configured.');
  }

  /**
   * Handles a critical status for a system component.
   * @param {string} component - The name of the component that went critical.
   */
  async _handleCriticalStatus(component) {
    debug(`🚨 CRITICAL STATUS DETECTED for component: ${component}.`);
    // In a real-world scenario, this could trigger alerts, graceful degradation,
    // or attempt a controlled shutdown/restart of the specific component or the whole system.
    // For now, we just log the event.
  }

  /**
   * Gets a service instance by name.
   * @param {string} name - The name of the service.
   * @returns {object} The service instance.
   */
  getService(name) {
    if (!this.isInitialized) {
      throw new SystemError('System not initialized. Call initialize() first.', 'SYS_NOT_INITIALIZED');
    }
    const service = this.services.get(name);
    if (!service) {
      throw new SystemError(`Service not found: ${name}`, 'SYS_SERVICE_NOT_FOUND');
    }
    return service;
  }

  /**
   * Executes an operation within a managed database transaction.
   * @param {Function} operation - The function to execute within the transaction.
   * @returns {Promise<any>} The result of the operation.
   */
  async executeInTransaction(operation) {
    const transactionManager = this.getService('transactionManager');
    return transactionManager.withTransaction(operation);
  }

  /**
   * Gets the current overall system health status.
   * @returns {Promise<object>} The system health report.
   */
  async getSystemHealth() {
    const healthMonitor = this.getService('healthMonitor');
    return healthMonitor.getHealth();
  }

  /**
   * Cleans up all system resources and stops background processes.
   */
  async cleanup() {
    debug('Cleaning up system resources...');
    
    // Stop services that have background processes first
    if (this.services.has('healthMonitor')) {
      this.services.get('healthMonitor').stop();
    }
    if (this.services.has('syncService')) {
        this.services.get('syncService').cleanup();
    }

    // Clean up managers
    if (this.services.has('transactionManager')) {
      await this.services.get('transactionManager').cleanupAll();
    }
    if (this.services.has('connectionManager')) {
      await this.services.get('connectionManager').cleanup();
    }
    if (this.services.has('monitor')) {
      this.services.get('monitor').removeAllListeners();
    }

    this.services.clear();
    this.isInitialized = false;
    this._initPromise = null;
    debug('System cleanup complete.');
  }
}

module.exports = SystemIntegrator;