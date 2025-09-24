import dotenv from 'dotenv'; 
dotenv.config(); 
 
import app from './app.js';
import { initDatabase } from './config/db.js';
 
const PORT = process.env.PORT || 3000; 

// Initialize database before starting the server
initDatabase()
  .then(() => {
    app.listen(PORT, () => { 
      console.log(`Attendance backend listening on port ${PORT}`); 
    });
  })
  .catch(err => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });