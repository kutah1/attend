/**
 * Database migrations setup
 * 
 * This file handles running any pending migrations when the server starts
 */

import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath, pathToFileURL } from 'url';
import { getDbConnection } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.join(__dirname, '../migrations');

/**
 * Run all pending migrations
 */
export async function runMigrations() {
  let db;
  try {
    db = await getDbConnection();
    
    // Create migrations table if it doesn't exist
    await db.run(`
      CREATE TABLE IF NOT EXISTS migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Get list of applied migrations
    const appliedMigrations = await db.all('SELECT name FROM migrations');
    const appliedMigrationNames = new Set(appliedMigrations.map(m => m.name));
    
    // Get list of migration files
    const migrationFiles = await fs.readdir(MIGRATIONS_DIR);
    
    // Separate SQL and JS migrations
    const sqlMigrations = migrationFiles.filter(file => file.endsWith('.sql') && file !== '20250928000000_implement_new_plan.sql');
    const jsMigrations = migrationFiles.filter(file => file.endsWith('.js') && file !== 'runPIIMigration.js');

    // Sort migrations by name (timestamp)
    sqlMigrations.sort();
    jsMigrations.sort();

    // Apply pending SQL migrations
    for (const migrationFile of sqlMigrations) {
      const migrationName = migrationFile.replace('.sql', '');
      
      if (appliedMigrationNames.has(migrationName)) {
        console.log(`Migration ${migrationName} already applied, skipping`);
        continue;
      }
      
      console.log(`Applying SQL migration: ${migrationName}`);
      
      const migrationPath = path.join(MIGRATIONS_DIR, migrationFile);
      const migrationSQL = await fs.readFile(migrationPath, 'utf-8');
      
      await db.run('BEGIN TRANSACTION');
      
      try {
        const statements = migrationSQL.split(';').filter(stmt => stmt.trim());
        for (const statement of statements) {
          if (statement) {
            await db.run(statement);
          }
        }
        
        await db.run('INSERT INTO migrations (name) VALUES (?)', [migrationName]);
        await db.run('COMMIT');
        console.log(`SQL migration ${migrationName} applied successfully`);
      } catch (error) {
        await db.run('ROLLBACK');
        console.error(`Failed to apply SQL migration ${migrationName}:`, error);
        throw error;
      }
    }

    // Apply pending JS migrations
    for (const migrationFile of jsMigrations) {
      const migrationName = migrationFile.replace('.js', '');

      if (appliedMigrationNames.has(migrationName)) {
        console.log(`Migration ${migrationName} already applied, skipping`);
        continue;
      }

      console.log(`Applying JS migration: ${migrationName}`);

      await db.run('BEGIN TRANSACTION');

      try {
        const migrationPath = path.join(MIGRATIONS_DIR, migrationFile);
        const migrationModule = await import(pathToFileURL(migrationPath).toString());

        if (typeof migrationModule.up !== 'function') {
          throw new Error(`Migration ${migrationName} does not have an 'up' function.`);
        }

        await migrationModule.up(db);
        await db.run('INSERT INTO migrations (name) VALUES (?)', [migrationName]);
        await db.run('COMMIT');
        console.log(`JS migration ${migrationName} applied successfully`);
      } catch (error) {
        await db.run('ROLLBACK');
        console.error(`Failed to apply JS migration ${migrationName}:`, error);
        throw error;
      }
    }
    
    console.log('All migrations applied successfully');
  } catch (error) {
    console.error('Error running migrations:', error);
    throw error;
  } finally {
    if (db) await db.close();
  }
}

// Run migrations if this file is executed directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations().then(() => {
    console.log('Migration process completed.');
    process.exit(0);
  });
}

export default runMigrations;
