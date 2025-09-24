import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

// Initialize Supabase client with fallback mechanism
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY; // Use the key as defined in .env

// Only create client if both URL and key are available
let supabase;
try {
  if (supabaseUrl && supabaseKey) {
    console.log('Initializing Supabase client...');
    supabase = createClient(supabaseUrl, supabaseKey);
    console.log('Supabase client initialized successfully.');
  } else {
    console.warn('Missing Supabase connection parameters. Cloud sync will be unavailable.');
    // Create a mock client for offline mode
    supabase = {
      from: () => ({
        select: () => Promise.resolve({ data: [], error: null }),
        insert: () => Promise.resolve({ data: null, error: { message: 'Offline mode' } }),
        upsert: () => Promise.resolve({ data: null, error: { message: 'Offline mode' } })
      })
    };
  }
} catch (error) {
  console.error('Error initializing Supabase client:', error);
  // Create a mock client as fallback
  supabase = {
    from: () => ({
      select: () => Promise.resolve({ data: [], error: null }),
      insert: () => Promise.resolve({ data: null, error: { message: 'Client initialization failed' } }),
      upsert: () => Promise.resolve({ data: null, error: { message: 'Client initialization failed' } })
    })
  };
}

class SupabaseService {
  static async syncSchool(school) {
    try {
      // Format data for Supabase (non-PII only)
      const schoolData = {
        id: school.id,
        name: school.name, 
        plan_code: school.plan_code || 'free',
        created_at: new Date().toISOString()
      };
      
      // Insert or update in Supabase
      const { data, error } = await supabase
        .from('schools')
        .upsert(schoolData, { onConflict: 'id' });
      
      if (error) throw error;
      
      return data;
    } catch (error) {
      console.error('Error syncing school to Supabase:', error);
      throw error;
    }
  }
  
  static async syncClass(classData) {
    try {
      // Format data for Supabase (non-PII only)
      const supabaseClass = {
        id: classData.id,
        school_id: classData.school_id,
        name: classData.name,
        created_at: new Date().toISOString()
      };
      
      // Insert or update in Supabase
      const { data, error } = await supabase
        .from('classes')
        .upsert(supabaseClass, { onConflict: 'id' });
      
      if (error) throw error;
      
      return data;
    } catch (error) {
      console.error('Error syncing class to Supabase:', error);
      throw error;
    }
  }
  
  static async syncTeacher(teacher) {
    try {
      // Format data for Supabase (non-PII only)
      const teacherData = {
        id: teacher.id,
        teacher_code: teacher.teacher_code,
        school_id: teacher.school_id,
        role: teacher.role,
        approved: teacher.approved,
        created_at: new Date().toISOString()
      };
      
      // Insert or update in Supabase
      const { data, error } = await supabase
        .from('teachers_cloud')
        .upsert(teacherData, { onConflict: 'id' });
      
      if (error) throw error;
      
      return data;
    } catch (error) {
      console.error('Error syncing teacher to Supabase:', error);
      throw error;
    }
  }
  
  static async syncStudent(student) {
    try {
      // Format data for Supabase (non-PII only)
      const studentData = {
        id: student.id,
        student_code: student.student_code,
        class_id: student.class_id,
        school_id: student.school_id,
        is_active: true,
        created_at: new Date().toISOString()
      };
      
      // Insert or update in Supabase
      const { data, error } = await supabase
        .from('students')
        .upsert(studentData, { onConflict: 'id' });
      
      if (error) throw error;
      
      return data;
    } catch (error) {
      console.error('Error syncing student to Supabase:', error);
      throw error;
    }
  }
  
  static async syncAttendance(attendance) {
    try {
      // Format data for Supabase
      const attendanceData = {
        id: attendance.id,
        school_id: attendance.school_id,
        class_id: attendance.class_id,
        student_code: attendance.student_code,
        teacher_code: attendance.teacher_code,
        date: attendance.date,
        status: attendance.status,
        local_updated_at: attendance.updated_at,
        server_updated_at: new Date().toISOString()
      };
      
      // Check for conflicts first
      const { data: existingRecord, error: fetchError } = await supabase
        .from('attendance')
        .select('*')
        .eq('student_code', attendance.student_code)
        .eq('date', attendance.date)
        .single();
      
      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 means no rows returned
        throw fetchError;
      }
      
      // If record exists, check timestamps for conflict resolution
      if (existingRecord) {
        const existingDate = new Date(existingRecord.local_updated_at);
        const newDate = new Date(attendance.updated_at);
        
        // If existing record is newer, we have a conflict
        if (existingDate > newDate) {
          return {
            conflict: true,
            current: existingRecord
          };
        }
        
        // If our record is newer or same time, update it
        attendanceData.id = existingRecord.id;
      }
      
      // Insert or update in Supabase
      const { data, error } = await supabase
        .from('attendance')
        .upsert(attendanceData, { onConflict: 'id' });
      
      if (error) throw error;
      
      return { conflict: false, data };
    } catch (error) {
      console.error('Error syncing attendance to Supabase:', error);
      throw error;
    }
  }
  
  static async syncAuditLog(logEntry) {
    try {
      // Format data for Supabase
      const logData = {
        id: logEntry.id || uuidv4(),
        school_id: logEntry.school_id,
        actor: logEntry.actor,
        action: logEntry.action,
        details: logEntry.details ? JSON.parse(logEntry.details) : {},
        created_at: logEntry.timestamp || new Date().toISOString()
      };
      
      // Insert in Supabase (audit logs are append-only)
      const { data, error } = await supabase
        .from('audit_logs')
        .insert(logData);
      
      if (error) throw error;
      
      return data;
    } catch (error) {
      console.error('Error syncing audit log to Supabase:', error);
      throw error;
    }
  }
  
  // Fetch data from Supabase and sync locally
  static async syncFromSupabase() {
    const db = await getDbConnection();
    
    try {
      await db.run('BEGIN TRANSACTION');
      
      // Sync schools
      const { data: schools, error: schoolsError } = await supabase
        .from('schools')
        .select('*');
      
      if (schoolsError) throw schoolsError;
      
      for (const school of schools) {
        const localSchool = await db.get('SELECT * FROM schools WHERE id = ?', [school.id]);
        
        if (!localSchool) {
          await db.run(
            'INSERT INTO schools (id, name, plan_code, created_at) VALUES (?, ?, ?, ?)',
            [school.id, school.name, school.plan_code, school.created_at]
          );
        } else if (new Date(localSchool.created_at) < new Date(school.created_at)) {
          await db.run(
            'UPDATE schools SET name = ?, plan_code = ? WHERE id = ?',
            [school.name, school.plan_code, school.id]
          );
        }
      }
      
      // Sync classes
      const { data: classes, error: classesError } = await supabase
        .from('classes')
        .select('*');
      
      if (classesError) throw classesError;
      
      for (const cls of classes) {
        const localClass = await db.get('SELECT * FROM classes WHERE id = ?', [cls.id]);
        
        if (!localClass) {
          await db.run(
            'INSERT INTO classes (id, name, school_id) VALUES (?, ?, ?)',
            [cls.id, cls.name, cls.school_id]
          );
        }
      }
      
      // Sync teachers (cloud data)
      const { data: teachers, error: teachersError } = await supabase
        .from('teachers_cloud')
        .select('*');
      
      if (teachersError) throw teachersError;
      
      for (const teacher of teachers) {
        const localTeacher = await db.get('SELECT * FROM teachers WHERE id = ?', [teacher.id]);
        
        if (!localTeacher) {
          await db.run(
            'INSERT INTO teachers (id, teacher_code, role, school_id, approved) VALUES (?, ?, ?, ?, ?)',
            [teacher.id, teacher.teacher_code, teacher.role, teacher.school_id, teacher.approved]
          );
        } else if (localTeacher.approved !== teacher.approved) {
          await db.run(
            'UPDATE teachers SET approved = ? WHERE id = ?',
            [teacher.approved, teacher.id]
          );
        }
      }
      
      // Sync students
      const { data: students, error: studentsError } = await supabase
        .from('students')
        .select('*');
      
      if (studentsError) throw studentsError;
      
      for (const student of students) {
        const localStudent = await db.get('SELECT * FROM students WHERE id = ?', [student.id]);
        
        if (!localStudent) {
          await db.run(
            'INSERT INTO students (id, student_code, class_id, school_id) VALUES (?, ?, ?, ?)',
            [student.id, student.student_code, student.class_id, student.school_id]
          );
        }
      }
      
      // Sync attendance (with conflict resolution)
      const { data: attendanceRecords, error: attendanceError } = await supabase
        .from('attendance')
        .select('*');
      
      if (attendanceError) throw attendanceError;
      
      let conflicts = [];
      
      for (const record of attendanceRecords) {
        const localRecord = await db.get(
          'SELECT * FROM attendance WHERE student_code = ? AND date = ?',
          [record.student_code, record.date]
        );
        
        if (!localRecord) {
          await db.run(
            'INSERT INTO attendance (id, student_code, teacher_code, date, status, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
            [record.id, record.student_code, record.teacher_code, record.date, record.status, record.local_updated_at]
          );
        } else {
          const localDate = new Date(localRecord.updated_at);
          const cloudDate = new Date(record.local_updated_at);
          
          if (cloudDate > localDate) {
            // Cloud is newer, update local
            await db.run(
              'UPDATE attendance SET status = ?, teacher_code = ?, updated_at = ? WHERE id = ?',
              [record.status, record.teacher_code, record.local_updated_at, localRecord.id]
            );
            
            // Log the change in audit log
            await db.run(
              'INSERT INTO audit_logs (id, school_id, actor, action, details) VALUES (?, ?, ?, ?, ?)',
              [
                uuidv4(),
                record.school_id,
                'system',
                'CLOUD_SYNC_UPDATE',
                JSON.stringify({
                  old_status: localRecord.status,
                  new_status: record.status,
                  student_code: record.student_code,
                  date: record.date
                })
              ]
            );
          } else if (cloudDate < localDate) {
            // Local is newer, track for upload in next sync
            conflicts.push({
              local: localRecord,
              cloud: record
            });
          }
        }
      }
      
      await db.run('COMMIT');
      
      return {
        success: true,
        conflicts
      };
    } catch (error) {
      await db.run('ROLLBACK');
      console.error('Error syncing from Supabase:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  // Upload pending changes to Supabase
  static async syncPendingChanges() {
    const db = await getDbConnection();
    
    try {
      // Get all audit logs that haven't been synced
      const auditLogs = await db.all('SELECT * FROM audit_logs');
      
      // Sync each audit log
      for (const log of auditLogs) {
        await this.syncAuditLog(log);
      }
      
      return { success: true, count: auditLogs.length };
    } catch (error) {
      console.error('Error syncing pending changes:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  // Test Supabase connection
  static async testConnection() {
    try {
      // Log connection parameters (without sensitive info)
      console.log(`Testing Supabase connection to URL: ${supabaseUrl ? 'Set' : 'Not set'}, Key: ${supabaseKey ? 'Set' : 'Not set'}`);
      
      // Validate connection parameters
      if (!supabaseUrl || !supabaseKey) {
        console.error('Supabase connection parameters missing');
        return { connected: false, error: 'Missing connection parameters' };
      }
      
      // Attempt a simpler query to test connection
      const { data, error } = await supabase.from('schools').select('id').limit(1);
      
      if (error) {
        console.error('Supabase query error:', error.message);
        return { connected: false, error: error.message || 'Unknown error' };
      }
      
      console.log('Supabase connection successful!');
      return { connected: true };
    } catch (error) {
      console.error('Supabase connection test failed with exception:', error.message || 'No error details');
      return { 
        connected: false, 
        error: error.message || 'Unknown connection error',
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      };
    }
  }
}

export default SupabaseService;