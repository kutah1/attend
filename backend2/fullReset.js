/**
 * Full System Reset and Sync Utility
 * 
 * This script performs a complete reset and resync of the system:
 * 1. Resets the local database
 * 2. Generates test data
 * 3. Syncs all data to Supabase
 */

import { spawn } from 'child_process';

// Function to run a script and return a promise
function runScript(script, args = []) {
  return new Promise((resolve, reject) => {
    console.log(`\n=== Running: node ${script} ${args.join(' ')} ===\n`);
    
    const child = spawn('node', [script, ...args], {
      stdio: 'inherit',
      shell: true
    });
    
    child.on('close', code => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Script ${script} exited with code ${code}`));
      }
    });
    
    child.on('error', reject);
  });
}

async function main() {
  try {
    console.log('🚀 Full System Reset and Sync');
    console.log('=======================================');
    
    // Step 1: Reset the database
    console.log('\n📑 Step 1: Resetting database...');
    await runScript('resetDatabase.js', ['--with-data']);
    
    // Step 2: Check that data exists
    console.log('\n📑 Step 2: Verifying test data...');
    
    // Import dynamically to avoid database connections interfering
    const { checkRecordCounts } = await import('./generateTestData.js');
    await checkRecordCounts();
    
    // Step 3: Sync data to Supabase
    console.log('\n📑 Step 3: Syncing to Supabase...');
    await runScript('syncData.js', ['push']);
    
    console.log('\n✅ Full system reset and sync completed successfully!');
    
  } catch (error) {
    console.error('\n❌ Error during reset and sync:', error);
    process.exit(1);
  }
}

main();