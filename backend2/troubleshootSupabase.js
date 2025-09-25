/**
 * Supabase Connection Troubleshooter
 * 
 * This script helps troubleshoot issues with the Supabase connection
 * and ensures proper data synchronization.
 */

import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import { getDbConnection } from './config/db.js';
import SupabaseService from './services/supabaseService.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Check if .env file exists
const envFilePath = path.join(__dirname, '.env');
const hasEnvFile = fs.existsSync(envFilePath);

async function troubleshootSupabaseConnection() {
  console.log('========== Supabase Connection Troubleshooter ==========');
  
  // Step 1: Check for .env file
  console.log('\n1. Checking for .env file:');
  if (hasEnvFile) {
    console.log('✅ .env file found');
    
    // Read the file content without revealing sensitive values
    const envContent = fs.readFileSync(envFilePath, 'utf8');
    const hasSupabaseUrl = envContent.includes('SUPABASE_URL=');
    const hasSupabaseKey = envContent.includes('SUPABASE_KEY=');
    
    if (hasSupabaseUrl && hasSupabaseKey) {
      console.log('✅ SUPABASE_URL and SUPABASE_KEY are defined in .env file');
    } else {
      console.log('❌ SUPABASE_URL and/or SUPABASE_KEY are missing in .env file');
      console.log('Please update your .env file with the correct Supabase credentials');
    }
  } else {
    console.log('❌ .env file not found');
    
    // Create example .env file
    const exampleEnvContent = `# Supabase Configuration
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=your-service-role-key-here

# Server Configuration
PORT=5000
NODE_ENV=development

# Optional Settings
LOG_LEVEL=info
OFFLINE_MODE=false`;
    
    const exampleEnvPath = path.join(__dirname, '.env.example');
    fs.writeFileSync(exampleEnvPath, exampleEnvContent);
    console.log(`Created .env.example file at ${exampleEnvPath}`);
    console.log('Please copy this file to .env and fill in your Supabase credentials');
  }
  
  // Step 2: Check environment variables
  console.log('\n2. Checking environment variables:');
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_KEY;
  
  if (supabaseUrl) {
    console.log('✅ SUPABASE_URL is set:', maskUrl(supabaseUrl));
  } else {
    console.log('❌ SUPABASE_URL is not set in environment');
  }
  
  if (supabaseKey) {
    console.log('✅ SUPABASE_KEY is set:', maskKey(supabaseKey));
  } else {
    console.log('❌ SUPABASE_KEY is not set in environment');
  }
  
  // Step 3: Test Supabase connection
  console.log('\n3. Testing Supabase connection:');
  
  try {
    const connectionResult = await SupabaseService.testConnection();
    
    if (connectionResult.connected) {
      console.log('✅ Successfully connected to Supabase!');
    } else {
      console.log(`❌ Failed to connect to Supabase: ${connectionResult.error || 'Unknown error'}`);
      if (connectionResult.error && connectionResult.error.includes('authentication')) {
        console.log('This error may indicate that your Supabase API key is invalid or expired.');
      }
      if (connectionResult.error && connectionResult.error.includes('network')) {
        console.log('This error may indicate network connectivity issues or incorrect Supabase URL.');
      }
    }
  } catch (error) {
    console.error('❌ Error testing Supabase connection:', error.message);
  }
  
  // Step 4: Check local database
  console.log('\n4. Checking local database:');
  
  try {
    const db = await getDbConnection();
    
    // Check number of records in each table
    const tables = ['schools', 'classes', 'teachers', 'students', 'attendance', 'audit_logs'];
    console.log('Record counts in local database:');
    
    for (const table of tables) {
      const result = await db.get(`SELECT COUNT(*) as count FROM ${table}`);
      console.log(`- ${table}: ${result.count} records`);
    }
    
    await db.close();
  } catch (error) {
    console.error('❌ Error accessing local database:', error.message);
  }
  
  // Step 5: Suggest solutions
  console.log('\n5. Recommendations:');
  
  if (!supabaseUrl || !supabaseKey) {
    console.log('- Add valid SUPABASE_URL and SUPABASE_KEY to your .env file');
    console.log('- You can find these values in your Supabase dashboard under Settings > API');
  }
  
  console.log('- Ensure you have created the required tables in your Supabase project');
  console.log('- Check for any firewall or network restrictions that might block access to Supabase');
  console.log('- Verify that your Supabase project is active and not paused');
  console.log('- To manually trigger a sync, use the /sync/push endpoint');
  
  console.log('\n=======================================================');
}

// Test the sync functionality by attempting to sync some data
async function testSync() {
  console.log('\n6. Testing sync functionality:');
  
  try {
    // First check connection
    const connectionResult = await SupabaseService.testConnection();
    if (!connectionResult.connected) {
      console.log('❌ Cannot test sync - Supabase connection not available');
      return;
    }
    
    console.log('Attempting to sync data to Supabase...');
    const result = await SupabaseService.syncPendingChanges();
    
    console.log('Sync result:', result);
    
    if (result.synced > 0) {
      console.log('✅ Successfully synced some records to Supabase!');
    } else if (result.total === 0) {
      console.log('ℹ️ No records to sync. Local database may be empty.');
    } else {
      console.log('❌ Failed to sync any records to Supabase.');
    }
  } catch (error) {
    console.error('❌ Error testing sync functionality:', error);
  }
}

// Helper functions
function maskUrl(url) {
  if (!url) return 'not set';
  try {
    const urlObj = new URL(url);
    return `${urlObj.protocol}//${urlObj.hostname}/...`;
  } catch (e) {
    return 'invalid URL format';
  }
}

function maskKey(key) {
  if (!key) return 'not set';
  return key.length > 8 ? `${key.substring(0, 4)}...${key.substring(key.length - 4)}` : '********';
}

// Run the troubleshooter
troubleshootSupabaseConnection()
  .then(() => testSync())
  .then(() => {
    console.log('\nTroubleshooting complete.');
    process.exit(0);
  })
  .catch(error => {
    console.error('Error during troubleshooting:', error);
    process.exit(1);
  });