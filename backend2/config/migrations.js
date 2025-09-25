/**
 * Database migrations setup
 * 
 * This file handles running any pending migrations when the server starts
 */

import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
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
    const sqlMigrations = migrationFiles.filter(file => file.endsWith('.sql'));
    
    // Sort migrations by name (timestamp)
    sqlMigrations.sort();
    
    // Apply pending migrations
    for (const migrationFile of sqlMigrations) {
      const migrationName = migrationFile.replace('.sql', '');
      
      // Skip already applied migrations
      if (appliedMigrationNames.has(migrationName)) {
        console.log(`Migration ${migrationName} already applied, skipping`);
        continue;
      }
      
      console.log(`Applying migration: ${migrationName}`);
      
      // Read migration SQL
      const migrationPath = path.join(MIGRATIONS_DIR, migrationFile);
      const migrationSQL = await fs.readFile(migrationPath, 'utf-8');
      
      // Begin transaction
      await db.run('BEGIN TRANSACTION');
      
      try {
        // Execute migration statements
        const statements = migrationSQL
          .split(';')
          .filter(stmt => stmt.trim())
          .map(stmt => stmt.trim());
          
        for (const statement of statements) {
          if (statement) {
            await db.run(statement);
          }
        }
        
        // Record migration as applied
        await db.run('INSERT INTO migrations (name) VALUES (?)', [migrationName]);
        
        // Commit transaction
        await db.run('COMMIT');
        console.log(`Migration ${migrationName} applied successfully`);
      } catch (error) {
        // Rollback transaction on error
        await db.run('ROLLBACK');
        console.error(`Failed to apply migration ${migrationName}:`, error);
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