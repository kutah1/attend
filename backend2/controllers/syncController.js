import * as improvedSyncService from '../services/improvedSyncService.js';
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

export async function pushChanges(req, res) {
  try {
    const { changes } = req.body;
    const user = req.user; // Get authenticated user from req.user
    // Implement validation for incoming changes if necessary
    const result = await improvedSyncService.processPushChanges(changes, user);
    res.status(200).json(result);
  } catch (error) {
    logger.error('Error in pushChanges controller:', error);
    res.status(500).json({ error: error.message });
  }
}

export async function pullChanges(req, res) {
  try {
    const { lastSyncAt, limit, offset } = req.query; // Assuming lastSyncAt, limit, offset are passed as query parameters
    const result = await improvedSyncService.processPullChanges(lastSyncAt, limit, offset);
    res.status(200).json(result);
  } catch (error) {
    logger.error('Error in pullChanges controller:', error);
    res.status(500).json({ error: error.message });
  }
}
