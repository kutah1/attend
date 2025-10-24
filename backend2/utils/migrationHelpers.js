import path from 'path';
import fs from 'fs/promises';
import { getCurrentTimestamp } from './sqliteHelpers.js';

/**
 * Safely execute a SQL statement in SQLite
 * @param {object} db - Database connection
 * @param {string} statement - SQL statement to execute
 * @param {string} context - Context for error messages
 */
async function executeSafely(db, statement, context) {
    try {
        if (statement.toLowerCase().includes('pragma')) {
            await db.run(statement);
        } else if (statement.toLowerCase().startsWith('create table')) {
            await db.exec(statement + ';');
        } else if (statement.toLowerCase().startsWith('create index')) {
            await db.run(statement + ';');
        } else {
            await db.run(statement + ';');
        }
    } catch (error) {
        if (error.message.includes('table already exists')) {
            console.log(`Table already exists in ${context}, continuing...`);
        } else if (error.message.includes('no such table')) {
            console.log(`Table does not exist in ${context}, continuing...`);
        } else if (error.message.includes('index already exists')) {
            console.log(`Index already exists in ${context}, continuing...`);
        } else {
            throw error;
        }
    }
}

/**
 * Clean and parse SQL content
 * @param {string} sql - Raw SQL content
 * @returns {string[]} Array of clean SQL statements
 */
function parseSQLContent(sql) {
    return sql
        .split(';')
        .map(stmt => stmt.trim())
        .filter(stmt => {
            if (!stmt) return false;
            const noComments = stmt
                .replace(/--.*$/gm, '')  // Remove single-line comments
                .replace(/\/\*[\s\S]*?\*\//gm, '')  // Remove multi-line comments
                .trim();
            return noComments.length > 0;
        });
}

/**
 * Check if a migration file is cloud-only
 * @param {string} filename - Migration filename
 * @returns {boolean} True if cloud-only
 */
function isCloudOnlyMigration(filename) {
    return filename.includes('cloud_') ||
           filename.includes('supabase_') ||
           filename.includes('postgres_') ||
           filename.includes('rls_');
}

/**
 * Check if a file should be excluded from migrations
 * @param {string} filename - Migration filename
 * @returns {boolean} True if file should be excluded
 */
function isExcludedFile(filename) {
    const excludedFiles = [
        'runMigrations.js',
        'reset.js',
        'rollback.js',
        'testMigration.js',
        'generateMigration.js'
    ];
    return excludedFiles.includes(filename) || 
           filename.startsWith('test_') ||
           filename.startsWith('util_');
}

/**
 * Apply a single SQL migration file
 * @param {object} db - Database connection
 * @param {string} migrationSQL - SQL content to execute
 * @param {string} migrationName - Name of migration for tracking
 */
export async function applySQLMigration(db, migrationSQL, migrationName) {
    console.log(`Applying SQL migration: ${migrationName}`);
    const startTime = Date.now();
    
    await db.run('BEGIN TRANSACTION');
    
    try {
        const statements = parseSQLContent(migrationSQL);
        
        for (const statement of statements) {
            await executeSafely(db, statement, migrationName);
        }
        
        const duration = Date.now() - startTime;
        
        await db.run(
            'INSERT INTO migrations (name, applied_at, duration_ms) VALUES (?, ?, ?)',
            [migrationName, getCurrentTimestamp(), duration]
        );
        
        await db.run('COMMIT');
        console.log(`SQL migration ${migrationName} applied successfully (${duration}ms)`);
    } catch (error) {
        await db.run('ROLLBACK');
        throw error;
    }
}

/**
 * Get pending migrations
 * @param {object} db - Database connection
 * @param {string} migrationsDir - Path to migrations directory
 * @returns {Promise<object>} Object with SQL and JS migrations
 */
export async function getPendingMigrations(db, migrationsDir) {
    // Get list of applied migrations
    const appliedMigrations = await db.all('SELECT name FROM migrations');
    const appliedMigrationNames = new Set(appliedMigrations.map(m => m.name));
    
    // Get list of migration files
    const migrationFiles = await fs.readdir(migrationsDir);
    
    const sqlMigrations = migrationFiles
        .filter(file => file.endsWith('.sql'))
        .filter(file => !isCloudOnlyMigration(file));
        
    const jsMigrations = migrationFiles
        .filter(file => file.endsWith('.js'))
        .filter(file => !file.startsWith('cloud_'))
        .filter(file => !isExcludedFile(file));
        
    // Sort by timestamp prefix
    sqlMigrations.sort();
    jsMigrations.sort();
    
    return {
        sqlMigrations: sqlMigrations.filter(file => !appliedMigrationNames.has(file.replace('.sql', ''))),
        jsMigrations: jsMigrations.filter(file => !appliedMigrationNames.has(file.replace('.js', '')))
    };
}

/**
 * Initialize migrations table
 * @param {object} db - Database connection
 */
export async function initMigrationsTable(db) {
    await db.run(`
        CREATE TABLE IF NOT EXISTS migrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            applied_at TEXT NOT NULL,
            duration_ms INTEGER
        )
    `);

    // Check if duration_ms column exists and add it if not
    const columnInfo = await db.all("PRAGMA table_info(migrations);");
    const hasDurationMs = columnInfo.some(col => col.name === 'duration_ms');

    if (!hasDurationMs) {
        console.log("Adding 'duration_ms' column to 'migrations' table.");
        await db.run("ALTER TABLE migrations ADD COLUMN duration_ms INTEGER;");
    }
}