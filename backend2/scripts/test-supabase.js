// This script tests the Supabase connection independently
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

// Load environment variables
dotenv.config();

console.log('Supabase Connection Test');
console.log('=======================');

// Check if environment variables are set
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

console.log('Environment Variables Check:');
console.log(`- SUPABASE_URL: ${supabaseUrl ? '✓ Set' : '✗ Not Set'}`);
console.log(`- SUPABASE_KEY: ${supabaseKey ? '✓ Set' : '✗ Not Set'}`);
console.log();

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing required environment variables. Please check your .env file.');
  process.exit(1);
}

// Try to initialize the Supabase client
let supabase;
try {
  console.log('Initializing Supabase client...');
  supabase = createClient(supabaseUrl, supabaseKey);
  console.log('✓ Client initialized successfully');
} catch (error) {
  console.error('❌ Failed to initialize Supabase client:', error);
  process.exit(1);
}

// Test connection with a simple query
async function testConnection() {
  try {
    console.log('Testing connection with a simple query...');
    const start = Date.now();
    const { data, error } = await supabase.from('schools').select('*').limit(1);
    const duration = Date.now() - start;
    
    if (error) {
      console.error('❌ Query failed:', error);
      return false;
    }
    
    console.log(`✓ Query successful (${duration}ms)`);
    console.log('Response data:', data);
    return true;
  } catch (error) {
    console.error('❌ Connection test failed with exception:', error);
    return false;
  }
}

// Run the test
testConnection()
  .then(success => {
    if (success) {
      console.log('\n✅ Supabase connection is working correctly!');
      process.exit(0);
    } else {
      console.log('\n❌ Supabase connection test failed.');
      process.exit(1);
    }
  })
  .catch(err => {
    console.error('\n❌ Unexpected error:', err);
    process.exit(1);
  });