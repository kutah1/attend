import dotenv from 'dotenv'; 
dotenv.config(); 
 
import app from './app.js';
import { initializeDatabase } from './config/database.js';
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
 
const PORT = process.env.PORT || 5000; 

// Initialize database and run migrations before starting the server
async function startServer() {
  try {
    await initializeDatabase();
    
    // Start background sync process
    // let syncing = false;
    // setInterval(async () => {
    //   if (syncing) return;
    //   syncing = true;
    //   try {
    //     await ImprovedSyncService.processSyncQueue();
    //   } catch (err) {
    //     console.error('Error processing sync queue:', err);
    //   } finally {
    //     syncing = false;
    //   }
    // }, 30000); // Process queue every 30 seconds
        
    // Start the Express server
    app.listen(PORT, () => { 
      logger.info(`Attendance backend listening on port ${PORT}`); 
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
startServer();