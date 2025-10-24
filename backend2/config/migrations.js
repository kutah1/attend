/**
 * Database migrations setup
 * 
 * This file handles running any pending migrations when the server starts.
 * Supports both SQL and JS migrations, with SQLite compatibility handling.
 */

import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath, pathToFileURL } from 'url';
import { getDbConnection } from './db.js'; // Import the direct database connection
import {
    initMigrationsTable,
    getPendingMigrations,
    applySQLMigration
} from '../utils/migrationHelpers.js';
import { getCurrentTimestamp } from '../utils/sqliteHelpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.join(__dirname, '../migrations');

export async function runMigrations() {
  let db;
  try {
    db = await getDbConnection(); // Use the direct database connection
    console.log('runMigrations: After getDbConnection. db is:', !!db);
    
    // Initialize migrations tracking table
    console.log('runMigrations: Before initMigrationsTable.');
    await initMigrationsTable(db);
    console.log('runMigrations: After initMigrationsTable. db is:', !!db);
    console.log('Migrations table initialized');
    
    // Get list of pending migrations
    const { sqlMigrations, jsMigrations } = await getPendingMigrations(db, MIGRATIONS_DIR);
    
    console.log('Found pending migrations:', {
      sql: sqlMigrations.length,
      js: jsMigrations.length
    });

    // Apply pending SQL migrations
    for (const migrationFile of sqlMigrations) {
      const migrationName = migrationFile.replace('.sql', '');
      const migrationPath = path.join(MIGRATIONS_DIR, migrationFile);
      
      console.log(`Processing SQL migration: ${migrationName}`);
      
      try {
        const migrationSQL = await fs.readFile(migrationPath, 'utf8');
        console.log(`runMigrations: Before applySQLMigration for ${migrationName}. db is:`, !!db);
        await applySQLMigration(db, migrationSQL, migrationName);
        console.log(`runMigrations: After applySQLMigration for ${migrationName}. db is:`, !!db);
      } catch (error) {
        console.error(`Failed to process SQL migration ${migrationName}:`, error);
        if (db) await db.run('ROLLBACK').catch(() => {});
        throw error;
      }
    }

    // Apply pending JS migrations
    for (const migrationFile of jsMigrations) {
      const migrationName = migrationFile.replace('.js', '');
      console.log(`Processing JS migration: ${migrationName}`);

      try {
        const migrationPath = path.join(MIGRATIONS_DIR, migrationFile);
        const migrationModule = await import(pathToFileURL(migrationPath).toString());

        if (typeof migrationModule.up !== 'function') {
          throw new Error(`Migration ${migrationName} does not have an 'up' function. Make sure the file exports an 'up' function.`);
        }

        const startTime = Date.now();
        console.log(`runMigrations: Before BEGIN TRANSACTION for ${migrationName}. db is:`, !!db);
        await db.run('BEGIN TRANSACTION');
        console.log(`runMigrations: After BEGIN TRANSACTION for ${migrationName}. db is:`, !!db);
        try {
          console.log(`runMigrations: Before migrationModule.up for ${migrationName}. db is:`, !!db);
          await migrationModule.up(db);
          console.log(`runMigrations: After migrationModule.up for ${migrationName}. db is:`, !!db);
          const duration = Date.now() - startTime;
          console.log(`runMigrations: Before INSERT INTO migrations for ${migrationName}. db is:`, !!db);
          await db.run(
            'INSERT INTO migrations (name, applied_at, duration_ms) VALUES (?, ?, ?)',
            [migrationName, getCurrentTimestamp(), duration]
          );
          console.log(`runMigrations: After INSERT INTO migrations for ${migrationName}. db is:`, !!db);
          console.log(`runMigrations: Before COMMIT for ${migrationName}. db is:`, !!db);
          await db.run('COMMIT');
          console.log(`runMigrations: After COMMIT for ${migrationName}. db is:`, !!db);
          console.log(`JS migration ${migrationName} completed successfully in ${duration}ms`);
        } catch (error) {
          console.log(`runMigrations: Before ROLLBACK for ${migrationName}. db is:`, !!db);
          await db.run('ROLLBACK');
          console.log(`runMigrations: After ROLLBACK for ${migrationName}. db is:`, !!db);
          console.error(`Failed to apply JS migration ${migrationName}:`, error);
          throw new Error(`Failed to apply JS migration ${migrationName}: ${error.message}`);
        }
        console.log(`JS migration ${migrationName} completed successfully`);
      } catch (error) {
        console.error(`Failed to process JS migration ${migrationName}:`, error);
        if (db) await db.run('ROLLBACK').catch(() => {});
        throw error;
      }
    }

    console.log('All migrations completed successfully');
  } catch (error) {
    console.error('Migration process failed:', error);
    throw error;
  } finally {
    console.log('runMigrations: Finally block reached. db is:', !!db);
    // No need to release connection as getDbConnection manages a singleton
  }      


// Run migrations if this file is executed directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations().then(() => {
    console.log('Migration process completed successfully');
    process.exit(0);
  }).catch(error => {
    console.error('Migration process failed:', error);
    process.exit(1);
  });
}

export default runMigrations;
