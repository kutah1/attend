import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create database directory if it doesn't exist
async function ensureDbDirectory() {
  const dbDir = path.resolve(__dirname, '../data');
  try {
    await fs.mkdir(dbDir, { recursive: true });
  } catch (error) {
    if (error.code !== 'EEXIST') {
      throw error;
    }
  }
}

let dbPromise = null; // Use a promise to ensure only one opening process

async function getDbConnection() {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = (async () => { // Assign the promise immediately
    await ensureDbDirectory();
    
    const dbFileName = process.env.DATABASE_URL || 
      path.resolve(__dirname, '../data/attendance.db');
      
    try {
      const db = await open({
        filename: dbFileName,
        driver: sqlite3.Database
      });
      
      await db.run('PRAGMA foreign_keys = ON;');
      await db.run('PRAGMA journal_mode = WAL;');
      await db.run('PRAGMA busy_timeout = 5000;');
      await db.run('PRAGMA synchronous = NORMAL;');
      
      return db;
    } catch (error) {
      console.error('Database connection error:', error);
      dbPromise = null; // Reset promise on error to allow retry
      throw error;
    }
  })(); // Immediately invoke the async function to get the promise

  return dbPromise;
}

export { getDbConnection };