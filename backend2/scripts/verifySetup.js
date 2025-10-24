import { getDbConnection } from '../config/db.js';
import { getCurrentTimestamp, generateUUID } from '../utils/sqliteHelpers.js';
import { withTransaction } from '../utils/dbHelpers.js';

async function verifySetup() {
    console.log('Starting verification...');
    let db;
    
    try {
        // 1. Test database connection
        console.log('Testing database connection...');
        db = await getDbConnection();
        console.log('Database connection successful');
        
        // 2. Test basic transaction
        console.log('\nTesting transaction support...');
        await withTransaction(async (db) => {
            const schoolId = generateUUID();
            await db.run(
                'INSERT INTO schools (id, slug, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
                [schoolId, 'test-school', 'Test School', getCurrentTimestamp(), getCurrentTimestamp()]
            );
            
            // Verify insertion
            const school = await db.get('SELECT * FROM schools WHERE id = ?', [schoolId]);
            if (!school) throw new Error('School not found after insertion');
            
            // Clean up
            await db.run('DELETE FROM schools WHERE id = ?', [schoolId]);
        });
        console.log('Transaction support verified');
        
        // 3. Test foreign key constraints
        console.log('\nTesting foreign key constraints...');
        try {
            await db.run(
                'INSERT INTO classes (id, school_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
                [generateUUID(), generateUUID(), 'Test Class', getCurrentTimestamp(), getCurrentTimestamp()]
            );
            throw new Error('Foreign key constraint failed - inserted class with invalid school_id');
        } catch (error) {
            if (error.message.includes('FOREIGN KEY constraint failed')) {
                console.log('Foreign key constraints working correctly');
            } else {
                throw error;
            }
        }
        
        // 4. Test indexes
        console.log('\nChecking indexes...');
        const indexes = await db.all("SELECT name FROM sqlite_master WHERE type='index';");
        console.log('Found indexes:', indexes.map(i => i.name).join(', '));
        
        // 5. Verify all required tables exist
        console.log('\nVerifying required tables...');
        const tables = await db.all("SELECT name FROM sqlite_master WHERE type='table';");
        const requiredTables = [
            'schools',
            'classes',
            'teachers_local',
            'students_local',
            'attendance',
            'attendance_queue_local',
            'import_staging_local'
        ];
        
        for (const table of requiredTables) {
            if (!tables.some(t => t.name === table)) {
                throw new Error(`Required table ${table} not found`);
            }
        }
        console.log('All required tables present');
        
        console.log('\nVerification completed successfully!');
        
    } catch (error) {
        console.error('Verification failed:', error);
        process.exit(1);
    } finally {
        if (db) await db.close();
    }
}

// Run verification if executed directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    verifySetup().then(() => process.exit(0));
}

export default verifySetup;