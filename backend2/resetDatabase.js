/**
 * Database Reset Utility
 * 
 * This script completely resets the database by:
 * 1. Deleting the current database file
 * 2. Reinitializing the schema
 * 3. Optionally generating fresh test data
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase } from './config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, 'attendance.db');

// Get command line args
const args = process.argv.slice(2);
const generateData = args.includes('--with-data');

async function resetDatabase() {
  console.log('🚀 Database Reset Utility');
  console.log('----------------------------------------');
  
  try {
    // Step 1: Check if database file exists and delete it
    if (fs.existsSync(dbPath)) {
      console.log(`Found database at: ${dbPath}`);
      console.log('Deleting existing database file...');
      fs.unlinkSync(dbPath);
      console.log('✅ Database file deleted successfully');
    } else {
      console.log('No existing database file found, will create new one');
    }
    
    // Step 2: Initialize the database with fresh schema
    console.log('\nInitializing database schema...');
    await initDatabase();
    console.log('✅ Database schema initialized successfully');
    
    // Step 3: Generate test data if requested
    if (generateData) {
      console.log('\nGenerating test data...');
      const { generateTestData } = await import('./generateTestData.js');
      await generateTestData();
      console.log('✅ Test data generated successfully');
    }
    
    console.log('\n✅ Database reset complete!');
    
    if (generateData) {
      console.log('The database has been reset with fresh test data.');
    } else {
      console.log('The database has been reset with empty tables.');
      console.log('Run "node generateTestData.js" to populate with test data.');
    }
    
  } catch (error) {
    console.error('❌ Error resetting database:', error);
  } finally {
    // Force exit to ensure all connections are closed
    process.exit(0);
  }
}

// Run the reset operation
resetDatabase();