import { getDbConnection } from '../config/database.js';

const knex = getDbConnection();

export async function getHealthStatusService() {
  try {
    await knex.raw('SELECT 1'); // Test database connection
    return { status: 'OK', message: 'Backend service is healthy and database is connected' };
  } catch (error) {
    console.error('Health check failed: Database connection error', error);
    return { status: 'ERROR', message: 'Backend service is unhealthy: Database connection failed' };
  }
}