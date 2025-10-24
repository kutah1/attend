/**
 * PII fields migration
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function up(db) {
  console.log('Starting PII fields migration...');

  // Read migration SQL file
  const migrationPath = path.join(__dirname, '20250925_add_pii_fields.sql');
  const migrationSQL = await fs.readFile(migrationPath, 'utf-8');

  // Execute migration statements
  const statements = migrationSQL.split(';').filter(stmt => stmt.trim());
  for (const statement of statements) {
    if (statement.trim()) {
      await db.run(statement.trim());
    }
  }
  console.log('PII fields migration completed successfully');
}

export async function down(db) {
  // No down migration provided for this PII change, as it's typically additive.
  // If a down migration is needed, it would involve reversing the SQL changes.
  console.log('No down migration for PII fields.');
}