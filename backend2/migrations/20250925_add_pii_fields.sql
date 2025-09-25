-- SQLite Migration Script for PII Fields
-- This script adds missing PII fields to the database schema

-- Students table PII fields
ALTER TABLE students ADD COLUMN first_name TEXT;
ALTER TABLE students ADD COLUMN last_name TEXT;

-- Teachers table PII fields
ALTER TABLE teachers ADD COLUMN full_name TEXT;
ALTER TABLE teachers ADD COLUMN email TEXT;
ALTER TABLE teachers ADD COLUMN phone TEXT;

-- Create index on teacher email (for login/lookup)
CREATE INDEX IF NOT EXISTS idx_teachers_email ON teachers(email);

-- Log migration in a migrations table
CREATE TABLE IF NOT EXISTS migrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO migrations (name) VALUES ('add_pii_fields_20250925');