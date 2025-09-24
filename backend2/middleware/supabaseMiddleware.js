/**
 * Middleware to handle Supabase connection errors gracefully
 * This allows the app to continue running in offline mode when cloud sync is unavailable
 */

import SupabaseService from '../services/supabaseService.js';

// Flag to track Supabase availability
let isSupabaseAvailable = false; // Start assuming unavailable until confirmed
let lastSupabaseCheck = null;
let connectionAttempts = 0;
const CHECK_INTERVAL = 5 * 60 * 1000; // Check every 5 minutes
const MAX_ATTEMPTS = 3; // After 3 failed attempts, check less frequently
const EXTENDED_CHECK_INTERVAL = 30 * 60 * 1000; // 30 minutes after MAX_ATTEMPTS reached

// Test the Supabase connection
async function testSupabaseConnection() {
  try {
    console.log('Testing Supabase connection...');
    // Try a simple query to verify connection
    const result = await SupabaseService.testConnection();
    
    if (result.connected) {
      console.log('✅ Supabase connection successful!');
      isSupabaseAvailable = true;
      return true;
    } else {
      console.error(`❌ Supabase connection failed: ${result.error || 'No error details'}`);
      isSupabaseAvailable = false;
      return false;
    }
  } catch (error) {
    console.error('❌ Supabase connection test threw an exception:', error);
    isSupabaseAvailable = false;
    return false;
  } finally {
    lastSupabaseCheck = Date.now();
  }
}

// Initialize the connection check
testSupabaseConnection();

export default async function supabaseMiddleware(req, res, next) {
  const currentTime = Date.now();
  
  // Determine check interval based on connection attempts
  const interval = connectionAttempts >= MAX_ATTEMPTS ? EXTENDED_CHECK_INTERVAL : CHECK_INTERVAL;
  
  // Check if we're in forced offline mode
  const offlineMode = process.env.OFFLINE_MODE === 'true';
  
  if (offlineMode) {
    isSupabaseAvailable = false;
    if (!lastSupabaseCheck) {
      console.log('🔌 Running in offline mode. Cloud sync disabled.');
      lastSupabaseCheck = currentTime;
    }
  }
  // Only check connection periodically if not in offline mode
  else if (!lastSupabaseCheck || (currentTime - lastSupabaseCheck > interval)) {
    const connected = await testSupabaseConnection();
    
    if (connected) {
      connectionAttempts = 0; // Reset attempts counter on success
    } else {
      connectionAttempts++; // Increment attempts counter on failure
      console.log(`Connection attempts: ${connectionAttempts}/${MAX_ATTEMPTS} before extended interval`);
    }
  }
  
  // Add availability flag to request object
  req.isSupabaseAvailable = isSupabaseAvailable;
  
  // Always continue, even if Supabase is unavailable - local-first approach
  next();
}

// Export the connection state for use in other parts of the app
export const getSupabaseStatus = () => ({
  available: isSupabaseAvailable,
  lastChecked: lastSupabaseCheck ? new Date(lastSupabaseCheck).toISOString() : null
});