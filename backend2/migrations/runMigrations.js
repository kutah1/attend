import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// The single, consolidated migration file
const MIGRATION_FILE = '20251024000000_consolidated_local_schema.sql';

 export async function runMigrations() {
  const db = await getDbConnection();
  
  try {
    // Create migrations table if it doesn't exist
    await db.run(`
      CREATE TABLE IF NOT EXISTS migrations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        executed_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Check if the consolidated migration has already been executed
    const executedMigration = await db.get('SELECT name FROM migrations WHERE name = ?', MIGRATION_FILE);
    
    if (!executedMigration) {
      console.log(`Running migration: ${MIGRATION_FILE}`);
      
      // Read the migration file
      const migration = await fs.readFile(path.join(__dirname, MIGRATION_FILE), 'utf8');
      
      try {
        // Execute the migration
        await db.exec(migration);
        
        // Record the migration
        await db.run(
          'INSERT INTO migrations (id, name) VALUES (?, ?)',
          [uuidv4(), MIGRATION_FILE]
        );
        
        console.log(`Migration completed: ${MIGRATION_FILE}`);
      } catch (error) {
        console.error(`Error in migration ${MIGRATION_FILE}:`, error);
        throw error; // Rethrow to indicate failure
      }
    } else {
      console.log(`Migration already executed: ${MIGRATION_FILE}`);
    }
    
    console.log('Migration check completed.');
  } catch (error) {
    console.error('Migration process failed:', error);
    throw error; // Ensure the process exits with an error status
  } finally {
    // The database connection should remain open for the application's lifetime.
    // It will be closed gracefully by the SIGINT handler in server.js.
  }
}
