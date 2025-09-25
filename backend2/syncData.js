/**
 * Sync Utility
 * 
 * This script synchronizes local data with Supabase cloud storage.
 * It provides the following options:
 * - Check Supabase connection
 * - Sync all local data to Supabase
 * - Pull data from Supabase to local
 */

import dotenv from 'dotenv';
import SupabaseService from './services/supabaseService.js';

// Load environment variables
dotenv.config();

// Get command line args
const args = process.argv.slice(2);
const action = args[0] || 'test'; // Default to 'test' if no action specified

async function main() {
  console.log('🚀 Supabase Sync Utility');
  console.log('----------------------------------------');
  
  try {
    // Check connection first regardless of action
    console.log('Checking Supabase connection...');
    const connectionTest = await SupabaseService.testConnection();
    
    if (!connectionTest.connected) {
      console.error('❌ Cannot connect to Supabase:', connectionTest.error);
      console.error('Please check your SUPABASE_URL and SUPABASE_KEY environment variables.');
      process.exit(1);
    }
    
    console.log('✅ Supabase connection successful!');
    
    // Perform the requested action
    switch (action) {
      case 'test':
        // Already tested the connection above
        break;
      
      case 'push':
        console.log('\n📤 Syncing local data to Supabase...');
        const pushResult = await SupabaseService.syncPendingChanges();
        
        console.log('\n=== Sync Results ===');
        console.log(`Total entities processed: ${pushResult.total}`);
        console.log(`Successfully synced: ${pushResult.synced}`);
        console.log(`Failed: ${pushResult.failed}`);
        
        if (pushResult.by_entity) {
          console.log('\nBy Entity Type:');
          for (const [entity, count] of Object.entries(pushResult.by_entity)) {
            console.log(`- ${entity}: ${count}`);
          }
        }
        
        if (pushResult.errors && pushResult.errors.length > 0) {
          console.log('\n❌ Errors:');
          pushResult.errors.forEach(err => {
            console.log(`- ${err.entity} (${err.id}): ${err.error}`);
          });
        }
        
        if (pushResult.success) {
          console.log('\n✅ All data successfully synced to Supabase!');
        } else {
          console.log('\n⚠️ Some data failed to sync. See errors above.');
        }
        break;
      
      case 'pull':
        console.log('\n📥 Pulling data from Supabase to local database...');
        const pullResult = await SupabaseService.syncFromSupabase();
        
        if (pullResult.success) {
          console.log('✅ Successfully pulled data from Supabase!');
          
          if (pullResult.conflicts && pullResult.conflicts.length > 0) {
            console.log(`\n⚠️ Found ${pullResult.conflicts.length} conflicts:`);
            pullResult.conflicts.forEach((conflict, i) => {
              console.log(`\nConflict #${i+1}:`);
              console.log(`- Local record (${conflict.local.id}): ${conflict.local.status} @ ${conflict.local.updated_at}`);
              console.log(`- Cloud record (${conflict.cloud.id}): ${conflict.cloud.status} @ ${conflict.cloud.local_updated_at}`);
            });
            console.log('\nLocal records that are newer than cloud will be synced in the next push operation.');
          } else {
            console.log('No data conflicts found.');
          }
        } else {
          console.log('❌ Failed to pull data from Supabase.');
        }
        break;
      
      default:
        console.error(`❌ Unknown action: ${action}`);
        console.error('Valid actions are: test, push, pull');
        process.exit(1);
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

main();