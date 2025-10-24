/**
 * Database Reset Utility
 * 
 * This script completely resets the database by:
 * 1. Deleting the current database file
 * 2. Running all migrations to create schema
 * 3. Generating test data
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDbConnection } from './config/db.js';
import { generateTestData } from './generateTestData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function resetDatabase() {
  console.log('🚀 Database Reset Utility');
  console.log('----------------------------------------');
  
  // Path to database file and data directory
  const dataDir = path.resolve(__dirname, 'data');
  const dbPath = path.resolve(dataDir, 'attendance.db');
  
  try {
    // Create data directory if it doesn't exist
    await fs.mkdir(dataDir, { recursive: true });
    
    // Delete existing database if it exists
    try {
      await fs.unlink(dbPath);
      console.log('✅ Existing database deleted');
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      console.log('No existing database found');
    }
    
    // Let the db connection create a new database file
    const db = await getDbConnection();
    console.log('✅ New database file created');
    
    try {
      // Run all migrations
      const migrations = await fs.readdir(path.resolve(__dirname, 'migrations'));
      const sqlMigrations = migrations
        .filter(file => file.endsWith('.sql'))
        .sort(); // Ensure ordered execution
      
      console.log(`Found ${sqlMigrations.length} SQL migrations to run`);
      
      for (const migration of sqlMigrations) {
        console.log(`Running migration: ${migration}`);
        const sql = await fs.readFile(
          path.resolve(__dirname, 'migrations', migration),
          'utf8'
        );
        
        // Split SQL into individual statements
        const statements = sql
          .split(';')
          .map(s => s.trim())
          .filter(s => s.length > 0);
        
        // Execute each statement
        for (const statement of statements) {
          await db.run(statement);
        }
      }
      
      console.log('✅ Migrations completed successfully');
      
      // Generate test data
      console.log('\nGenerating test data...');
      await generateTestData();
      console.log('✅ Test data generated');
      
      console.log('\n✅ Database reset completed successfully!');
      
    } finally {
      await db.close();
    }
  } catch (error) {
    console.error('❌ Error resetting database:', error);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  resetDatabase();
}

export { resetDatabase };