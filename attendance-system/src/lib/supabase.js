// supabase.js
// Supabase client configuration

import { createClient } from '@supabase/supabase-js';

// Set up Supabase client with environment variables
// These should be defined in your .env file
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Create client only if both URL and key are provided
let supabase = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

/**
 * Helper function to check if Supabase is configured
 * @returns {boolean} Whether Supabase client is available
 */
export function isSupabaseConfigured() {
  return supabase !== null;
}

/**
 * Get the Supabase client instance
 * @returns {object|null} The Supabase client or null if not configured
 */
export function getSupabase() {
  return supabase;
}

/**
 * Initialize Supabase with custom credentials
 * @param {string} url - Supabase URL
 * @param {string} key - Supabase API key
 */
export function initializeSupabase(url, key) {
  if (url && key) {
    supabase = createClient(url, key);
    return true;
  }
  return false;
}

export default supabase;
