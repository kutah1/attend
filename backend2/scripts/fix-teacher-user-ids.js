import { getDbConnection } from '../config/db.js';

async function fixTeacherUserIds() {
    let db;
    try {
        db = await getDbConnection();
        
        // First check the problematic record
        const teacher = await db.get(
            'SELECT * FROM teachers WHERE id = ?',
            ['181a81b5-39a4-4142-830f-aa888868f52b']
        );
        console.log('Found teacher:', teacher);
        
        if (teacher) {
            // Set user_id to null for this teacher
            await db.run(
                'UPDATE teachers SET user_id = NULL WHERE id = ?',
                [teacher.id]
            );
            console.log(`Updated teacher ${teacher.id} to have null user_id`);
        }

        // Also check for any other teachers with potentially invalid user_ids
        const allTeachers = await db.all('SELECT * FROM teachers WHERE user_id IS NOT NULL');
        console.log(`Found ${allTeachers.length} teachers with non-null user_ids`);
        
    } catch (error) {
        console.error('Error fixing teacher user_ids:', error);
    } finally {
        if (db) await db.close();
    }
}

// Run the fix
fixTeacherUserIds().then(() => {
    console.log('Completed teacher user_id fix');
    process.exit(0);
});