/**
 * Database migration runner for PII fields
 */

import { getDbConnection } from '../config/db.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Run the PII fields migration
 */
async function runPIIMigration() {
  let db;
  try {
    console.log('Starting PII fields migration...');
    db = await getDbConnection();
    
    // Check if migration has already been applied
    const migrationExists = await db.get(
      `SELECT * FROM migrations WHERE name = 'add_pii_fields_20250925'`
    ).catch(() => false);
    
    if (migrationExists) {
      console.log('Migration already applied. Skipping...');
      return;
    }
    
    // Read migration SQL file
    const migrationPath = path.join(__dirname, '20250925_add_pii_fields.sql');
    const migrationSQL = await fs.readFile(migrationPath, 'utf-8');
    
    // Begin transaction
    await db.run('BEGIN TRANSACTION');
    
    try {
      // Create migrations table if it doesn't exist
      await db.run(`
        CREATE TABLE IF NOT EXISTS migrations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      
      // Execute migration statements
      const statements = migrationSQL.split(';').filter(stmt => stmt.trim());
      for (const statement of statements) {
        if (statement.trim()) {
          await db.run(statement.trim());
        }
      }
      
      // Commit transaction
      await db.run('COMMIT');
      console.log('PII fields migration completed successfully');
    } catch (error) {
      // Rollback transaction on error
      await db.run('ROLLBACK');
      console.error('Migration failed:', error);
      throw error;
    }
  } catch (error) {
    console.error('Error in migration process:', error);
    process.exit(1);
  } finally {
    if (db) await db.close();
  }
}

// Run the migration if this file is executed directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runPIIMigration().then(() => {
    console.log('Migration process completed.');
    process.exit(0);
  });
}

export default runPIIMigration;