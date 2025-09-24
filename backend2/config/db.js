import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize database with DB file in the project directory
const dbPath = path.resolve(__dirname, '../attendance.db');

// Create a database connection
async function getDbConnection() {
  try {
    return open({
      filename: dbPath,
      driver: sqlite3.Database
    });
  } catch (error) {
    console.error('Database connection error:', error);
    throw error;
  }
}

// Initialize database with tables
async function initDatabase() {
  const db = await getDbConnection();
  
  // Create tables if they don't exist
  await db.exec(`
    -- Schools table
    CREATE TABLE IF NOT EXISTS schools (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      plan_code TEXT DEFAULT 'free',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    -- Classes table
    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      school_id TEXT NOT NULL,
      FOREIGN KEY (school_id) REFERENCES schools(id)
    );

    -- Teachers table
    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      teacher_code TEXT UNIQUE NOT NULL,
      role TEXT CHECK(role IN ('teacher', 'headteacher')) NOT NULL,
      school_id TEXT NOT NULL,
      approved BOOLEAN DEFAULT FALSE,
      FOREIGN KEY (school_id) REFERENCES schools(id)
    );

    -- Students table
    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      student_code TEXT UNIQUE NOT NULL,
      class_id TEXT NOT NULL,
      school_id TEXT NOT NULL,
      FOREIGN KEY (class_id) REFERENCES classes(id),
      FOREIGN KEY (school_id) REFERENCES schools(id)
    );

    -- Attendance table
    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      student_code TEXT NOT NULL,
      teacher_code TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT CHECK(status IN ('present', 'absent', 'late')) NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_code) REFERENCES students(student_code),
      FOREIGN KEY (teacher_code) REFERENCES teachers(teacher_code)
    );

    -- Audit logs table
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (school_id) REFERENCES schools(id)
    );
  `);
  
  await db.close();
  console.log('Database initialized successfully');
}

export { getDbConnection, initDatabase };