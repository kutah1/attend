import { getDbConnection } from '../config/db.js';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { runMigrations } from '../config/migrations.js';
import fs from 'fs/promises';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.test' }); // Load .env.test for testing

let dbPath;
let dbInstance; // To hold the main database connection for setup/teardown

export const setupTestDatabase = async () => {
  // Generate a unique database path for each test run
  dbPath = `attendance_test_${Date.now()}.db`;
  process.env.DATABASE_URL = dbPath;

  // Ensure a clean database for each test run
  try {
    await fs.unlink(dbPath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
  // Get a connection for migrations and store it
  dbInstance = await getDbConnection();
  await runMigrations(dbInstance); // Pass the db instance to runMigrations
};

export const teardownTestDatabase = async () => {
  if (dbPath) {
    try {
      if (dbInstance) {
        await dbInstance.close(); // Close the stored connection
        dbInstance = null; // Clear the instance
      }
      // Add a small delay to ensure the file handle is released
      await new Promise(resolve => setTimeout(resolve, 100));
      await fs.unlink(dbPath);
    } catch (error) {
      console.error(`Error deleting test database ${dbPath}:`, error);
    }
  }
};

export const createUser = async (userData) => {
  const db = await getDbConnection();
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(userData.password, salt);
  const id = uuidv4();

  await db.run(
    'INSERT INTO teachers_local (id, first_name, last_name, email, role, school_id, teacher_code, password_hash, approved) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, userData.first_name, userData.last_name, userData.email, userData.role, userData.school_id, userData.teacher_code, passwordHash, 1]
  );

  const teacher = await db.get('SELECT * FROM teachers_local WHERE id = ?', [id]);

  await db.close();

  return teacher;
};