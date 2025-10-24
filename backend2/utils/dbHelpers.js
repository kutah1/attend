import { getDbConnection } from '../config/db.js';

/**
 * Execute a function within a SQLite transaction
 * @param {Function} operation - Async function that takes a db connection
 */
export const withTransaction = async (operation) => {
    const db = await getDbConnection();
    try {
        await db.run('BEGIN TRANSACTION');
        const result = await operation(db);
        await db.run('COMMIT');
        return result;
    } catch (error) {
        await db.run('ROLLBACK');
        throw error;
    }
};

/**
 * Execute database operations in sequence within a transaction
 * @param {Array<Function>} operations - Array of async functions that take a db connection
 */
export const withTransactionBatch = async (operations) => {
    const db = await getDbConnection();
    try {
        await db.run('BEGIN TRANSACTION');
        const results = [];
        for (const operation of operations) {
            const result = await operation(db);
            results.push(result);
        }
        await db.run('COMMIT');
        return results;
    } catch (error) {
        await db.run('ROLLBACK');
        throw error;
    }
};

/**
 * Get a connection and ensure it's in a clean state
 */
export const getCleanConnection = async () => {
    const db = await getDbConnection();
    await db.run('PRAGMA foreign_keys = ON');
    return db;
};

/**
 * Execute a query with proper parameter binding
 * @param {object} db - Database connection
 * @param {string} sql - SQL query
 * @param {Array} params - Query parameters
 */
export const executeQuery = async (db, sql, params = []) => {
    try {
        return await db.run(sql, params);
    } catch (error) {
        console.error(`Error executing query: ${sql}`, error);
        throw error;
    }
};