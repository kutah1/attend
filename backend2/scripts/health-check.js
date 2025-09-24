// Health check script for the system
import dotenv from 'dotenv';
import { getDbConnection } from '../config/db.js';
import { createClient } from '@supabase/supabase-js';

// Load environment variables
dotenv.config();

console.log('System Health Check');
console.log('==================');
console.log(`Time: ${new Date().toISOString()}`);
console.log(`Node version: ${process.version}`);
console.log();

// Check environment variables
console.log('Environment Variables:');
const envVars = ['PORT', 'SUPABASE_URL', 'SUPABASE_KEY', 'JWT_SECRET', 'DEVICE_SALT'];
for (const envVar of envVars) {
  console.log(`- ${envVar}: ${process.env[envVar] ? '✓ Set' : '✗ Not Set'}`);
}
console.log();

// Check SQLite database
async function checkSqlite() {
  console.log('SQLite Database:');
  try {
    const db = await getDbConnection();
    const tables = await db.all("SELECT name FROM sqlite_master WHERE type='table'");
    console.log(`✓ Connected successfully (${tables.length} tables found)`);
    
    // Check specific tables
    const requiredTables = ['schools', 'classes', 'teachers', 'students', 'attendance', 'audit_logs'];
    const foundTables = tables.map(t => t.name);
    
    console.log('Required tables:');
    for (const table of requiredTables) {
      console.log(`- ${table}: ${foundTables.includes(table) ? '✓ Found' : '✗ Missing'}`);
    }
    
    await db.close();
    return true;
  } catch (error) {
    console.error('❌ SQLite connection failed:', error);
    return false;
  }
}

// Check Supabase connection
async function checkSupabase() {
  console.log('\nSupabase:');
  
  // Check if environment variables are set
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_KEY;
  
  if (!supabaseUrl || !supabaseKey) {
    console.log('❌ Missing Supabase environment variables');
    return false;
  }
  
  try {
    // Try to initialize Supabase client
    console.log('- Initializing client...');
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    // Test connection with a simple query
    console.log('- Testing connection...');
    const { data, error } = await supabase.from('schools').select('*').limit(1);
    
    if (error) {
      console.error('❌ Query failed:', error.message);
      return false;
    }
    
    console.log('✓ Connection successful');
    console.log(`✓ Retrieved ${data.length} records`);
    return true;
  } catch (error) {
    console.error('❌ Supabase connection failed:', error.message);
    return false;
  }
}

// Run checks
async function runChecks() {
  const sqliteOk = await checkSqlite();
  const supabaseOk = await checkSupabase();
  
  console.log('\nSummary:');
  console.log(`- SQLite:   ${sqliteOk ? '✅ OK' : '❌ Failed'}`);
  console.log(`- Supabase: ${supabaseOk ? '✅ OK' : '❌ Failed'}`);
  console.log('\nSystem Status:', sqliteOk ? '✅ Operational' : '❌ Degraded');
  
  if (!supabaseOk && sqliteOk) {
    console.log('\nRecommendation: The system can operate in offline mode, but cloud sync will be unavailable.');
  }
  
  process.exit(sqliteOk ? 0 : 1);
}

runChecks().catch(error => {
  console.error('Error running health checks:', error);
  process.exit(1);
});