import knex from 'knex';
import knexConfig from '../knexfile.js';
import path from 'path';
import { fileURLToPath } from 'url';
import winston from 'winston';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const environment = process.env.NODE_ENV || 'development';
const config = knexConfig[environment];

const db = knex(config);

export async function initializeDatabase() {
  try {
    // Ensure the migrations directory exists
    const migrationsDirectory = path.resolve(__dirname, '../migrations');
    // Note: In a real application, you might want to use a more robust way to ensure directory existence
    // For now, we'll assume it exists or knex will handle it during migration attempt.

    await db.migrate.latest({
      directory: migrationsDirectory
    });
    logger.info('Database migrations ran successfully!');
  } catch (error) {
    logger.error('Error running database migrations:', error);
    process.exit(1);
  }
}

export function getDbConnection() {
  return db;
}
