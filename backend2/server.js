import dotenv from 'dotenv'; 
dotenv.config(); 
 
import app from './app.js';
import { getDbConnection } from './config/db.js';
import { runMigrations } from './migrations/runMigrations.js';

import ImprovedSyncService from './services/improvedSyncService.js';
 
const PORT = process.env.PORT || 5000; 

// Initialize database and run migrations before starting the server
async function startServer() {
  try {
        // Initialize the database structure
        await getDbConnection();
        
        // Run any pending migrations
        await runMigrations();
        
        // Initialize the improved sync service
        await ImprovedSyncService.initialize();
        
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
          console.log(`Attendance backend listening on port ${PORT}`); 
        });
    // Graceful shutdown
    process.on('SIGINT', async () => {
      console.log('SIGINT signal received: closing database connection and exiting.');
      const db = await getDbConnection();
      if (db) {
        await db.close();
        console.log('Database connection closed.');
      }
      process.exit(0);
    });
  } catch (err) {
    console.error('Failed to initialize database or run migrations:', err);
    process.exit(1);
  }
}

// Start the server
startServer();