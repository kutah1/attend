import dotenv from 'dotenv'; 
dotenv.config(); 
 
import app from './app.js';
 
const PORT = process.env.PORT || 5000; 

// Initialize database and run migrations before starting the server
async function startServer() {
 
        // Initialize the database structure

        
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

}

// Start the server
startServer();