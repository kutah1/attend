import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { getDbConnection } from '../config/db.js';
import { v4 as uuidv4 } from 'uuid';
import TransactionService from './transactionService.js';
import ImprovedSyncService from './improvedSyncService.js';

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
  /**
   * Sync an individual item to Supabase
   * @param {string} entity - Entity type (schools, classes, teachers, students, attendance)
   * @param {string} operation - Operation type (create, update, delete)
   * @param {Object} data - Entity data
   * @returns {Promise<Object>} Sync result
   */
  static async syncItem(entity, operation, data) {
    try {
      console.log(`Syncing individual ${entity} (${operation}):`, data.id || data);
      
      if (operation === 'delete') {
        // Handle delete operation
        const { error } = await supabase.from(entity).delete().eq('id', data.id);
        if (error) throw error;
        return { success: true, message: `${entity} deleted` };
      }
      
      // For create/update, map to the appropriate sync method
      switch (entity) {
        case 'schools':
          return await this.syncSchool(data);
        
        case 'classes':
          return await this.syncClass(data);
        
        case 'teachers_cloud':
          return await this.syncTeacher(data);
        
        case 'students_cloud':
          return await this.syncStudent(data);
        
        case 'attendance':
          return await this.syncAttendance(data);
        
        case 'usage_counters':
          return await this.syncUsageCounter(data);
        
        case 'attendance_queue':
          return await this.syncAttendanceQueue(data);

        default:
          throw new Error(`Unknown entity type: ${entity}`);
      }
    } catch (error) {
      console.error(`Error syncing ${entity} item:`, error);
      throw error;
    }
  }

  static async syncSchool(school) {
    try {
      if (school.deleted) {
        const { error } = await supabase.from('schools').delete().eq('id', school.id);
        if (error) throw error;
        return { success: true, message: 'School deleted' };
      }

      // Generate a slug if not provided (required by Supabase schema)
      const slug = school.slug || school.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      
      // Validate plan_code - ensure it's either 'free' or 'pro'
      const validPlan = ['free', 'pro'].includes(school.plan_code?.toLowerCase()) 
        ? school.plan_code.toLowerCase() 
        : 'free';
      
      // Format data for Supabase (non-PII only)
      const schoolData = {
        id: school.id,
        name: school.name,
        slug: slug,  // Add required slug field
        plan_code: validPlan,
        is_deleted: school.is_deleted || false,
        created_at: school.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      // Check if school already exists with possibly different plan
      const { data: existingSchool } = await supabase
        .from('schools')
        .select('id, plan_code')
        .eq('id', school.id)
        .maybeSingle();
      
      if (existingSchool && existingSchool.plan_code) {
        // Keep the plan from Supabase as source of truth
        schoolData.plan_code = existingSchool.plan_code;
        
        // Also update local database with plan from Supabase
        const db = await getDbConnection();
        try {
          await db.run(
            'UPDATE schools SET plan_code = ?, updated_at = ? WHERE id = ?',
            [existingSchool.plan_code, new Date().toISOString(), school.id]
          );
            } finally {
              // await db.close(); // Removed to prevent premature connection closure
            }      }
        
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
      if (classData.deleted) {
        const { error } = await supabase.from('classes').delete().eq('id', classData.id);
        if (error) throw error;
        return { success: true, message: 'Class deleted' };
      }

      // Format data for Supabase (non-PII only)
      const supabaseClass = {
        id: classData.id,
        school_id: classData.school_id,
        name: classData.name,
        grade: classData.level || null, // Map existing level to grade
        section: classData.section || null,
        room: classData.room || null,
        schedule: classData.schedule || null,
        is_deleted: classData.is_deleted || false,
        created_at: classData.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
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
      if (teacher.deleted) {
        const { error } = await supabase.from('teachers_cloud').delete().eq('id', teacher.id);
        if (error) throw error;
        return { success: true, message: 'Teacher deleted' };
      }

      // Format data for Supabase (non-PII only)
      const teacherData = {
        id: teacher.id,
        teacher_code: teacher.teacher_code,
        school_id: teacher.school_id,
        user_id: teacher.user_id || null, // Assuming user_id is passed or null
        role: teacher.role,
        approved: teacher.approved,
        department: teacher.department || null,
        is_deleted: teacher.is_deleted || false,
        created_at: teacher.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      // PII fields (first_name, last_name) are stored locally only and should not be sent to Supabase.
      // The cloud schema for teachers_cloud does not include these fields.
      delete teacherData.first_name;
      delete teacherData.last_name;
      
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
      if (student.deleted) {
        const { error } = await supabase.from('students_cloud').delete().eq('id', student.id);
        if (error) throw error;
        return { success: true, message: 'Student deleted' };
      }

      // Format data for Supabase (non-PII only)
      const studentData = {
        id: student.id,
        student_code: student.student_code,
        class_id: student.class_id,
        school_id: student.school_id,
        status: student.status || 'enrolled',
        is_deleted: student.is_deleted || false,
        enrolled_at: student.enrolled_at || null,
        created_at: student.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      // PII fields (first_name, last_name) are stored locally only and should not be sent to Supabase.
      // The cloud schema for students_cloud does not include these fields.
      delete studentData.first_name;
      delete studentData.last_name;
      
      // Insert or update in Supabase
      const { data, error } = await supabase
        .from('students_cloud')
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
      if (attendance.deleted) {
        const { error } = await supabase.from('attendance').delete().eq('id', attendance.id);
        if (error) throw error;
        return { success: true, message: 'Attendance deleted' };
      }

      const attendanceData = {
        id: attendance.id,
        school_id: attendance.school_id,
        class_id: attendance.class_id,
        student_code: attendance.student_code,
        teacher_code: attendance.teacher_code,
        date: attendance.date,
        status: attendance.status,
        notes: attendance.notes,
        local_updated_at: attendance.local_updated_at,
        server_updated_at: new Date().toISOString(),
        approved_by: attendance.approved_by || null,
        conflict_version: attendance.conflict_version || 0,
        is_deleted: attendance.is_deleted || false
      };
      
      // Check for conflicts first
      const { data: existingRecord, error: fetchError } = await supabase
        .from('attendance')
        .select('id, local_updated_at, server_updated_at, conflict_version')
        .eq('student_code', attendance.student_code)
        .eq('date', attendance.date)
        .single();
      
      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 means no rows returned
        throw fetchError;
      }
      
      // If record exists, check timestamps and conflict_version for conflict resolution
      if (existingRecord) {
        const existingConflictVersion = existingRecord.conflict_version || 0;
        const incomingConflictVersion = attendanceData.conflict_version || 0;

        const existingServerUpdatedAt = new Date(existingRecord.server_updated_at || 0);
        const incomingServerUpdatedAt = new Date(attendanceData.server_updated_at || 0);

        let existingWins = false;

        if (existingConflictVersion > incomingConflictVersion) {
          existingWins = true;
        } else if (existingConflictVersion === incomingConflictVersion) {
          if (existingServerUpdatedAt > incomingServerUpdatedAt) {
            existingWins = true;
          }
        }

        if (existingWins) {
          // Existing record in Supabase is newer or has higher version, return conflict
          return {
            conflict: true,
            current: existingRecord
          };
        }
        
        // If our record is newer or same time/version, update it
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
  
  /**
   * Sync usage counter to Supabase
   * @param {Object} usageCounter - Usage counter data
   * @returns {Promise<Object>} Sync result
   */
  static async syncUsageCounter(usageCounter) {
    try {
      // Format data for Supabase
      const counterData = {
        id: usageCounter.id || uuidv4(),
        school_id: usageCounter.school_id,
        month_year: usageCounter.month_year,
        csv_exports: usageCounter.csv_exports || 0,
        classes_created: usageCounter.classes_created || 0,
        teachers_created: usageCounter.teachers_created || 0,
        attendance_records_marked: usageCounter.attendance_records_marked || 0,
        created_at: usageCounter.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      // Use upsert with onConflict to handle both insert and update atomically
      const { data, error } = await supabase
        .from('usage_counters')
        .upsert(counterData, { onConflict: 'school_id, month_year' });
      
      if (error) throw error;
      
      return data;
    } catch (error) {
      console.error('Error syncing usage counter to Supabase:', error);
      throw error;
    }
  }

  static async syncAttendanceQueue(queue) {
    try {
      const queueData = {
        id: queue.id || uuidv4(),
        school_id: queue.school_id,
        teacher_code: queue.teacher_code,
        date: queue.date,
        payload: queue.payload,
        status: queue.status || 'pending',
        local_updated_at: queue.local_updated_at || new Date().toISOString(),
        server_processed_at: queue.server_processed_at || null,
        error_details: queue.error_details || null,
        created_at: queue.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('attendance_queue')
        .upsert(queueData, { onConflict: 'id' });

      if (error) throw error;

      return data;
    } catch (error) {
      console.error('Error syncing attendance queue to Supabase:', error);
      throw error;
    }
  }
  
  // Fetch data from Supabase and sync locally
  static async syncAuditLog(log) {
    try {
      if (!log || !log.school_id || !log.actor || !log.action) {
        throw new Error('Invalid audit log data');
      }

      // Format the audit log for Supabase
      const auditData = {
        id: log.id,
        school_id: log.school_id,
        actor: log.actor,
        action: log.action,
        details: log.details,
        created_at: log.created_at || new Date().toISOString()
      };

      // Insert into Supabase
      const { data, error } = await supabase
        .from('audit_logs')
        .upsert(auditData, { onConflict: 'id' });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error syncing audit log to Supabase:', error);
      // Don't throw error to prevent disrupting the main flow
      return null;
    }
  }

  static async _getLastSyncedAt(db, tableName) {
    const row = await db.get('SELECT last_synced_at FROM last_sync_timestamps WHERE table_name = ?', [tableName]);
    return row ? row.last_synced_at : new Date(0).toISOString(); // Return epoch if never synced
  }

  static async _setLastSyncedAt(db, tableName, timestamp) {
    await db.run(
      'INSERT INTO last_sync_timestamps (table_name, last_synced_at) VALUES (?, ?) ON CONFLICT(table_name) DO UPDATE SET last_synced_at = ?',
      [tableName, timestamp, timestamp]
    );
  }

  static async syncFromSupabase() {
    const db = await getDbConnection();
    try {
      // Sync schools
      const lastSchoolSync = await this._getLastSyncedAt(db, 'schools');
      const { data: schools, error: schoolsError } = await supabase
        .from('schools')
        .select('*')
        .gte('updated_at', lastSchoolSync);
      
      if (schoolsError) throw schoolsError;
      
      for (const school of schools) {
        const localSchool = await db.get('SELECT * FROM schools WHERE id = ?', [school.id]);
        
        if (!localSchool) {
          await db.run(
            'INSERT INTO schools (id, name, slug, plan_code, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [school.id, school.name, school.slug, school.plan_code, school.is_deleted, school.created_at, school.updated_at]
          );
        } else {
          const localDate = new Date(localSchool.updated_at);
          const cloudDate = new Date(school.updated_at);
          
          if (cloudDate > localDate) {
            // Cloud is newer, update local
            await db.run(
              'UPDATE schools SET name = ?, slug = ?, plan_code = ?, is_deleted = ?, updated_at = ? WHERE id = ?',
              [school.name, school.slug, school.plan_code, school.is_deleted, school.updated_at, school.id]
            );
          } else if (cloudDate < localDate) {
            // Local is newer, track for upload in next sync
            await ImprovedSyncService.trackChange(db, 'schools', localSchool.id, 'update', localSchool);
          }
        }
      }
      await this._setLastSyncedAt(db, 'schools', new Date().toISOString());
      
      // Sync classes
      const lastClassSync = await this._getLastSyncedAt(db, 'classes');
      const { data: classes, error: classesError } = await supabase
        .from('classes')
        .select('*')
        .gte('updated_at', lastClassSync);
      
      if (classesError) throw classesError;
      
      for (const cls of classes) {
        const localClass = await db.get('SELECT * FROM classes WHERE id = ?', [cls.id]);
        
        if (!localClass) {
          await db.run(
            'INSERT INTO classes (id, name, school_id, grade, section, room, schedule, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [cls.id, cls.name, cls.school_id, cls.grade, cls.section, cls.room, cls.schedule, cls.is_deleted, cls.created_at, cls.updated_at]
          );
        } else {
          const localDate = new Date(localClass.updated_at);
          const cloudDate = new Date(cls.updated_at);
          
          if (cloudDate > localDate) {
            // Cloud is newer, update local
            await db.run(
              'UPDATE classes SET name = ?, school_id = ?, grade = ?, section = ?, room = ?, schedule = ?, is_deleted = ?, updated_at = ? WHERE id = ?',
              [cls.name, cls.school_id, cls.grade, cls.section, cls.room, cls.schedule, cls.is_deleted, cls.updated_at, cls.id]
            );
          } else if (cloudDate < localDate) {
            // Local is newer, track for upload in next sync
            await ImprovedSyncService.trackChange(db, 'classes', localClass.id, 'update', localClass);
          }
        }
      }
      await this._setLastSyncedAt(db, 'classes', new Date().toISOString());
      
      // Sync teachers (cloud data)
      const lastTeacherSync = await this._getLastSyncedAt(db, 'teachers_cloud');
      const { data: teachers, error: teachersError } = await supabase
        .from('teachers_cloud')
        .select('*')
        .gte('updated_at', lastTeacherSync);
      
      if (teachersError) throw teachersError;
      
      for (const teacher of teachers) {
        const localTeacher = await db.get('SELECT * FROM teachers_local WHERE id = ?', [teacher.id]);
        
        if (!localTeacher) {
          await db.run(
            'INSERT INTO teachers_local (id, teacher_code, school_id, role, approved, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [teacher.id, teacher.teacher_code, teacher.school_id, teacher.role, teacher.approved, teacher.is_deleted, teacher.created_at, teacher.updated_at]
          );
        } else {
          const localDate = new Date(localTeacher.updated_at);
          const cloudDate = new Date(teacher.updated_at);
          
          if (cloudDate > localDate) {
            // Cloud is newer, update local
            await db.run(
              'UPDATE teachers_local SET teacher_code = ?, school_id = ?, role = ?, approved = ?, is_deleted = ?, updated_at = ? WHERE id = ?',
              [teacher.teacher_code, teacher.school_id, teacher.role, teacher.approved, teacher.is_deleted, teacher.updated_at, teacher.id]
            );
          } else if (cloudDate < localDate) {
            // Local is newer, track for upload in next sync
            await ImprovedSyncService.trackChange(db, 'teachers_cloud', localTeacher.id, 'update', localTeacher);
          }
        }
      }
      await this._setLastSyncedAt(db, 'teachers_cloud', new Date().toISOString());
      
      // Sync students
      const lastStudentSync = await this._getLastSyncedAt(db, 'students_cloud');
      const { data: students, error: studentsError } = await supabase
        .from('students_cloud')
        .select('*')
        .gte('updated_at', lastStudentSync);
      
      if (studentsError) throw studentsError;
      
      for (const student of students) {
        const localStudent = await db.get('SELECT * FROM students_local WHERE id = ?', [student.id]);
        
        if (!localStudent) {
          await db.run(
            'INSERT INTO students_local (id, student_code, class_id, school_id, status, is_deleted, enrolled_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [student.id, student.student_code, student.class_id, student.school_id, student.status, student.is_deleted, student.enrolled_at, student.created_at, student.updated_at]
          );
        } else {
          const localDate = new Date(localStudent.updated_at);
          const cloudDate = new Date(student.updated_at);
          
          if (cloudDate > localDate) {
            // Cloud is newer, update local
            await db.run(
              'UPDATE students_local SET student_code = ?, class_id = ?, school_id = ?, status = ?, is_deleted = ?, enrolled_at = ?, updated_at = ? WHERE id = ?',
              [student.student_code, student.class_id, student.school_id, student.status, student.is_deleted, student.enrolled_at, student.updated_at, student.id]
            );
          } else if (cloudDate < localDate) {
            // Local is newer, track for upload in next sync
            await ImprovedSyncService.trackChange(db, 'students_cloud', localStudent.id, 'update', localStudent);
          }
        }
      }
      await this._setLastSyncedAt(db, 'students_cloud', new Date().toISOString());
      
      // Sync attendance (with conflict resolution)
      const lastAttendanceSync = await this._getLastSyncedAt(db, 'attendance');
      const { data: attendanceRecords, error: attendanceError } = await supabase
        .from('attendance')
        .select('*')
        .gte('updated_at', lastAttendanceSync);
      
      if (attendanceError) throw attendanceError;
      
      let conflicts = [];
      
      for (const record of attendanceRecords) {
        const localRecord = await db.get(
          'SELECT * FROM attendance WHERE student_code = ? AND date = ? AND school_id = ?',
          [record.student_code, record.date, record.school_id]
        );
        
        if (!localRecord) {
          await db.run(
            'INSERT INTO attendance (id, school_id, class_id, student_code, teacher_code, date, status, notes, local_updated_at, server_updated_at, approved_by, conflict_version, is_deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [record.id, record.school_id, record.class_id, record.student_code, record.teacher_code, record.date, record.status, record.notes, record.local_updated_at, record.server_updated_at, record.approved_by, record.conflict_version, record.is_deleted]
          );
        } else {
          const localConflictVersion = localRecord.conflict_version || 0;
          const cloudConflictVersion = record.conflict_version || 0;

          const localServerUpdatedAt = new Date(localRecord.server_updated_at || 0);
          const cloudServerUpdatedAt = new Date(record.server_updated_at || 0);

          let cloudWins = false;

          if (cloudConflictVersion > localConflictVersion) {
            cloudWins = true;
          } else if (cloudConflictVersion === localConflictVersion) {
            if (cloudServerUpdatedAt > localServerUpdatedAt) {
              cloudWins = true;
            }
          }
          
          if (cloudWins) {
            // Cloud is newer or has higher version, update local
            await db.run(
                          'UPDATE attendance SET school_id = ?, class_id = ?, student_code = ?, teacher_code = ?, date = ?, status = ?, notes = ?, local_updated_at = ?, server_updated_at = ?, approved_by = ?, conflict_version = ?, is_deleted = ? WHERE id = ?',
                          [record.school_id, record.class_id, record.student_code, record.teacher_code, record.date, record.status, record.notes, record.local_updated_at, record.server_updated_at, record.approved_by, record.conflict_version, record.is_deleted, localRecord.id]            );
            
            // Log the change in audit log
            // Removed audit_logs insertion as it's not in the Cloud schema
          } else if (!cloudWins && (localConflictVersion > cloudConflictVersion || (localConflictVersion === cloudConflictVersion && localServerUpdatedAt > cloudServerUpdatedAt))) {
            // Local is newer, track for upload in next sync
            conflicts.push({
              local: localRecord,
              cloud: record
            });
          }
        }
      }
      await this._setLastSyncedAt(db, 'attendance', new Date().toISOString());

      // Sync attendance queue
      const lastAttendanceQueueSync = await this._getLastSyncedAt(db, 'attendance_queue');
      const { data: attendanceQueues, error: attendanceQueueError } = await supabase
        .from('attendance_queue')
        .select('*')
        .gte('updated_at', lastAttendanceQueueSync);

      if (attendanceQueueError) throw attendanceQueueError;

      for (const queue of attendanceQueues) {
        const localQueue = await db.get('SELECT * FROM attendance_queue_local WHERE id = ?', [queue.id]);

        if (!localQueue) {
          await db.run(
            'INSERT INTO attendance_queue_local (id, school_id, teacher_code, date, payload, is_synced, sync_attempt_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [queue.id, queue.school_id, queue.teacher_code, queue.date, JSON.stringify(queue.payload), queue.is_synced, queue.sync_attempt_count, queue.created_at, queue.updated_at]
          );
        } else {
          const localUpdatedAt = new Date(localQueue.updated_at);
          const cloudUpdatedAt = new Date(queue.updated_at);
          const localIsSynced = localQueue.is_synced;
          const cloudStatus = queue.status;

          let cloudWins = false;

          // Cloud wins if its updated_at is newer
          if (cloudUpdatedAt > localUpdatedAt) {
            cloudWins = true;
          }
          // Cloud also wins if local is not synced and cloud status indicates processing is complete or in error
          if (!localIsSynced && (cloudStatus === 'complete' || cloudStatus === 'error')) {
            cloudWins = true;
          }

          if (cloudWins) {
            await db.run(
              'UPDATE attendance_queue_local SET school_id = ?, teacher_code = ?, date = ?, payload = ?, is_synced = ?, sync_attempt_count = ?, updated_at = ? WHERE id = ?',
              [queue.school_id, queue.teacher_code, queue.date, JSON.stringify(queue.payload), queue.is_synced, queue.sync_attempt_count, queue.updated_at, queue.id]
            );
          }
        }
      }
      await this._setLastSyncedAt(db, 'attendance_queue', new Date().toISOString());

      // Sync documents_local
      const lastDocumentsSync = await this._getLastSyncedAt(db, 'documents_local');
      const { data: documents, error: documentsError } = await supabase
        .from('documents_local')
        .select('*')
        .gte('updated_at', lastDocumentsSync);

      if (documentsError) throw documentsError;

      for (const doc of documents) {
        const localDoc = await db.get('SELECT * FROM documents_local WHERE id = ?', [doc.id]);

        if (!localDoc) {
          await db.run(
            'INSERT INTO documents_local (id, school_id, file_path, file_name, file_type, is_downloaded, is_deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [doc.id, doc.school_id, doc.file_path, doc.file_name, doc.file_type, doc.is_downloaded, doc.is_deleted, doc.created_at, doc.updated_at]
          );
        } else if (new Date(localDoc.updated_at) < new Date(doc.updated_at)) {
          await db.run(
            'UPDATE documents_local SET school_id = ?, file_path = ?, file_name = ?, file_type = ?, is_downloaded = ?, is_deleted = ?, updated_at = ? WHERE id = ?',
            [doc.school_id, doc.file_path, doc.file_name, doc.file_type, doc.is_downloaded, doc.is_deleted, doc.updated_at, doc.id]
          );
        }
      }
      await this._setLastSyncedAt(db, 'documents_local', new Date().toISOString());

      // Sync document_links_local
      const lastDocumentLinksSync = await this._getLastSyncedAt(db, 'document_links_local');
      const { data: documentLinks, error: documentLinksError } = await supabase
        .from('document_links_local')
        .select('*')
        .gte('created_at', lastDocumentLinksSync); // document_links_local only has created_at

      if (documentLinksError) throw documentLinksError;

      for (const link of documentLinks) {
        const localLink = await db.get('SELECT * FROM document_links_local WHERE id = ?', [link.id]);

        if (!localLink) {
          await db.run(
            'INSERT INTO document_links_local (id, document_id, entity_id, entity_type, created_at) VALUES (?, ?, ?, ?, ?)',
            [link.id, link.document_id, link.entity_id, link.entity_type, link.created_at]
          );
        } else if (new Date(localLink.created_at) < new Date(link.created_at)) {
          // Only update if cloud record is newer based on created_at (no updated_at for this table)
          await db.run(
            'UPDATE document_links_local SET document_id = ?, entity_id = ?, entity_type = ? WHERE id = ?',
            [link.document_id, link.entity_id, link.entity_type, link.id]
          );
        }
      }
      await this._setLastSyncedAt(db, 'document_links_local', new Date().toISOString());

      // Sync import_staging_local
      const lastImportStagingSync = await this._getLastSyncedAt(db, 'import_staging_local');
      const { data: importStagingRecords, error: importStagingError } = await supabase
        .from('import_staging_local')
        .select('*')
        .gte('updated_at', lastImportStagingSync);

      if (importStagingError) throw importStagingError;

      for (const record of importStagingRecords) {
        const localRecord = await db.get('SELECT * FROM import_staging_local WHERE id = ?', [record.id]);

        if (!localRecord) {
          await db.run(
            'INSERT INTO import_staging_local (id, school_id, upload_timestamp, data_type, raw_data_json, status, error_details, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [record.id, record.school_id, record.upload_timestamp, record.data_type, record.raw_data_json, record.status, record.error_details, record.created_by, record.created_at, record.updated_at]
          );
        } else if (new Date(localRecord.updated_at) < new Date(record.updated_at)) {
          await db.run(
            'UPDATE import_staging_local SET school_id = ?, upload_timestamp = ?, data_type = ?, raw_data_json = ?, status = ?, error_details = ?, created_by = ?, updated_at = ? WHERE id = ?',
            [record.school_id, record.upload_timestamp, record.data_type, record.raw_data_json, record.status, record.error_details, record.created_by, record.updated_at, record.id]
          );
        }
      }
      await this._setLastSyncedAt(db, 'import_staging_local', new Date().toISOString());
      
      return {
        success: true,
        conflicts
      };
    }
    finally {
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

export { supabase };
export default SupabaseService;
