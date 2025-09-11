/**
 * Database Migration Manager
 * Handles versioning and schema migrations for LocalDatabase
 */

class MigrationManager {
  constructor(db) {
    this.db = db;
  }

  /**
   * Initialize migrations table
   */
  async initialize() {
    await this.db.run(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        checksum TEXT NOT NULL
      )
    `);
  }

  /**
   * Get current schema version
   */
  async getCurrentVersion() {
    const result = await this.db.get(`
      SELECT MAX(version) as version
      FROM schema_migrations
    `);
    return result?.version || 0;
  }

  /**
   * Apply pending migrations
   */
  async applyMigrations(migrations) {
    const currentVersion = await this.getCurrentVersion();
    const pendingMigrations = migrations.filter(m => m.version > currentVersion);

    if (pendingMigrations.length === 0) {
      console.log('Database is up to date');
      return;
    }

    console.log(`Applying ${pendingMigrations.length} migrations...`);

    for (const migration of pendingMigrations) {
      await this.applyMigration(migration);
    }
  }

  /**
   * Apply single migration with transaction
   */
  async applyMigration(migration) {
    await this.db.beginTransaction();

    try {
      console.log(`Applying migration ${migration.version}: ${migration.name}`);

      // Run up migration
      await migration.up(this.db);

      // Record migration
      await this.db.run(`
        INSERT INTO schema_migrations (version, name, checksum)
        VALUES (?, ?, ?)
      `, [migration.version, migration.name, this.calculateChecksum(migration)]);

      await this.db.commitTransaction();
      console.log(`✓ Migration ${migration.version} applied successfully`);

    } catch (error) {
      await this.db.rollbackTransaction();
      throw new Error(`Migration ${migration.version} failed: ${error.message}`);
    }
  }

  /**
   * Rollback migrations
   */
  async rollback(steps = 1) {
    const migrations = await this.db.all(`
      SELECT version, name
      FROM schema_migrations
      ORDER BY version DESC
      LIMIT ?
    `, [steps]);

    console.log(`Rolling back ${migrations.length} migrations...`);

    for (const migration of migrations.reverse()) {
      await this.rollbackMigration(migration);
    }
  }

  /**
   * Rollback single migration
   */
  async rollbackMigration(migration) {
    await this.db.beginTransaction();

    try {
      console.log(`Rolling back migration ${migration.version}: ${migration.name}`);

      // Run down migration
      await migration.down(this.db);

      // Remove migration record
      await this.db.run(`
        DELETE FROM schema_migrations
        WHERE version = ?
      `, [migration.version]);

      await this.db.commitTransaction();
      console.log(`✓ Migration ${migration.version} rolled back successfully`);

    } catch (error) {
      await this.db.rollbackTransaction();
      throw new Error(`Rollback of migration ${migration.version} failed: ${error.message}`);
    }
  }

  /**
   * Calculate migration checksum
   */
  calculateChecksum(migration) {
    const crypto = require('crypto');
    const content = `${migration.version}-${migration.name}-${migration.up.toString()}-${migration.down.toString()}`;
    return crypto.createHash('md5').update(content).digest('hex');
  }

  /**
   * Get migration history
   */
  async getMigrationHistory() {
    return await this.db.all(`
      SELECT version, name, applied_at, checksum
      FROM schema_migrations
      ORDER BY version DESC
    `);
  }

  /**
   * Validate migration integrity
   */
  async validateMigrations(migrations) {
    const applied = await this.db.all(`
      SELECT version, checksum
      FROM schema_migrations
      ORDER BY version
    `);

    const errors = [];

    for (const appliedMigration of applied) {
      const migration = migrations.find(m => m.version === appliedMigration.version);
      
      if (!migration) {
        errors.push(`Migration ${appliedMigration.version} exists in database but not in code`);
        continue;
      }

      const checksum = this.calculateChecksum(migration);
      if (checksum !== appliedMigration.checksum) {
        errors.push(`Migration ${appliedMigration.version} has been modified after being applied`);
      }
    }

    if (errors.length > 0) {
      throw new Error('Migration validation failed:\n' + errors.join('\n'));
    }
  }
}

module.exports = MigrationManager;