import dotenv from 'dotenv'; 
dotenv.config(); 
 
import app from './app.js';
import { initDatabase } from './config/db.js';
import { runMigrations } from './config/migrations.js';
 
const PORT = process.env.PORT || 5000; 

// Initialize database and run migrations before starting the server
async function startServer() {
  try {
    // Initialize the database structure
    await initDatabase();
    
    // Run any pending migrations
    await runMigrations();
    
    // Start the Express server
    app.listen(PORT, () => { 
      console.log(`Attendance backend listening on port ${PORT}`); 
    });
  } catch (err) {
    console.error('Failed to initialize database or run migrations:', err);
    process.exit(1);
  }
}

// Start the server
startServer();