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
        
        case 'teachers':
          return await this.syncTeacher(data);
        
        case 'students':
          return await this.syncStudent(data);
        
        case 'attendance':
          return await this.syncAttendance(data);
        
        case 'audit_logs':
          return await this.syncAuditLog(data);
          
        case 'plan_events':
          return await this.syncPlanEvent(data);
          
        case 'usage_counters':
          return await this.syncUsageCounter(data);
        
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
        created_at: new Date().toISOString()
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
            'UPDATE schools SET plan_code = ? WHERE id = ?',
            [existingSchool.plan_code, school.id]
          );
        } finally {
          await db.close();
        }
      }
        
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
        level: classData.level,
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
      if (teacher.deleted) {
        const { error } = await supabase.from('teachers').delete().eq('id', teacher.id);
        if (error) throw error;
        return { success: true, message: 'Teacher deleted' };
      }

      // Format data for Supabase (non-PII only)
      const teacherData = {
        id: teacher.id,
        teacher_code: teacher.teacher_code,
        school_id: teacher.school_id,
        role: teacher.role,
        email: teacher.email,
        phone: teacher.phone,
        approved: teacher.approved,
        created_at: new Date().toISOString()
      };
      
      // Insert or update in Supabase
      const { data, error } = await supabase
        .from('teachers')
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
        const { error } = await supabase.from('students').delete().eq('id', student.id);
        if (error) throw error;
        return { success: true, message: 'Student deleted' };
      }

      // Format data for Supabase (non-PII only)
      const studentData = {
        id: student.id,
        student_code: student.student_code,
        class_id: student.class_id,
        school_id: student.school_id,
        first_name: student.first_name,
        last_name: student.last_name,
        dob: student.dob,
        gender: student.gender,
        parent_phone: student.parent_phone,
        active: student.active,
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
        note: attendance.note,
        local_updated_at: attendance.local_updated_at,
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
        const newDate = new Date(attendance.local_updated_at);
        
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
      
      // First check if this log entry already exists to avoid duplicate key errors
      const { data: existingLog } = await supabase
        .from('audit_logs')
        .select('id')
        .eq('id', logData.id)
        .maybeSingle();
        
      // If log entry already exists, skip it
      if (existingLog) {
        console.log(`Audit log ${logData.id} already exists in Supabase, skipping`);
        return existingLog;
      }
      
      // Otherwise insert the new log entry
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
  
  /**
   * Sync a plan event to Supabase
   * @param {Object} planEvent - Plan event data
   * @returns {Promise<Object>} Sync result
   */
  static async syncPlanEvent(planEvent) {
    try {
      // Ensure plan_code is valid ('free' or 'pro')
      const validPlan = ['free', 'pro'].includes(planEvent.plan_code?.toLowerCase()) 
        ? planEvent.plan_code.toLowerCase() 
        : 'free';
      
      // Format data for Supabase
      const planEventData = {
        id: planEvent.id || uuidv4(),
        school_id: planEvent.school_id,
        plan_code: validPlan,
        processed: planEvent.processed || false,
        created_at: planEvent.created_at || new Date().toISOString()
      };
      
      // Check if plan event already exists
      const { data: existingEvent } = await supabase
        .from('plan_events')
        .select('id')
        .eq('id', planEventData.id)
        .maybeSingle();
        
      // If event already exists, update it
      if (existingEvent) {
        const { data, error } = await supabase
          .from('plan_events')
          .update(planEventData)
          .eq('id', planEventData.id);
        
        if (error) throw error;
        return data;
      }
      
      // Otherwise insert the new plan event
      const { data, error } = await supabase
        .from('plan_events')
        .insert(planEventData);
      
      if (error) throw error;
      
      return data;
    } catch (error) {
      console.error('Error syncing plan event to Supabase:', error);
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
        created_at: usageCounter.created_at || new Date().toISOString()
      };
      
      // Check if counter record already exists
      const { data: existingCounter } = await supabase
        .from('usage_counters')
        .select('id')
        .eq('school_id', counterData.school_id)
        .eq('month_year', counterData.month_year)
        .maybeSingle();
        
      // If record exists, update it
      if (existingCounter) {
        counterData.id = existingCounter.id; // Ensure we use existing ID
        
        const { data, error } = await supabase
          .from('usage_counters')
          .update(counterData)
          .eq('id', counterData.id);
        
        if (error) throw error;
        return data;
      }
      
      // Otherwise insert the new counter record
      const { data, error } = await supabase
        .from('usage_counters')
        .insert(counterData);
      
      if (error) throw error;
      
      return data;
    } catch (error) {
      console.error('Error syncing usage counter to Supabase:', error);
      throw error;
    }
  }

  static async syncGamificationLeaderboard(leaderboard) {
    try {
      const leaderboardData = {
        id: leaderboard.id || uuidv4(),
        school_id: leaderboard.school_id,
        leaderboard: leaderboard.leaderboard,
        created_at: leaderboard.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('gamification_leaderboards')
        .upsert(leaderboardData, { onConflict: 'id' });

      if (error) throw error;

      return data;
    } catch (error) {
      console.error('Error syncing gamification leaderboard to Supabase:', error);
      throw error;
    }
  }

  static async syncGamificationChart(chart) {
    try {
      const chartData = {
        id: chart.id || uuidv4(),
        class_id: chart.class_id,
        chart_data: chart.chart_data,
        created_at: chart.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('gamification_charts')
        .upsert(chartData, { onConflict: 'id' });

      if (error) throw error;

      return data;
    } catch (error) {
      console.error('Error syncing gamification chart to Supabase:', error);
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
            'INSERT INTO schools (id, name, plan_code, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
            [school.id, school.name, school.plan_code, school.created_at, school.updated_at]
          );
        } else {
          const localDate = new Date(localSchool.updated_at);
          const cloudDate = new Date(school.updated_at);
          
          if (cloudDate > localDate) {
            // Cloud is newer, update local
            await db.run(
              'UPDATE schools SET name = ?, plan_code = ?, updated_at = ? WHERE id = ?',
              [school.name, school.plan_code, school.updated_at, school.id]
            );
          } else if (cloudDate < localDate) {
            // Local is newer, track for upload in next sync
            conflicts.push({
              entity: 'school',
              local: localSchool,
              cloud: school
            });
          }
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
            'INSERT INTO classes (id, name, school_id, level, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
            [cls.id, cls.name, cls.school_id, cls.level, cls.created_at, cls.updated_at]
          );
        } else {
          const localDate = new Date(localClass.updated_at);
          const cloudDate = new Date(cls.updated_at);
          
          if (cloudDate > localDate) {
            // Cloud is newer, update local
            await db.run(
              'UPDATE classes SET name = ?, school_id = ?, level = ?, updated_at = ? WHERE id = ?',
              [cls.name, cls.school_id, cls.level, cls.updated_at, cls.id]
            );
          } else if (cloudDate < localDate) {
            // Local is newer, track for upload in next sync
            conflicts.push({
              entity: 'class',
              local: localClass,
              cloud: cls
            });
          }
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
            'INSERT INTO teachers (id, teacher_code, role, school_id, approved, email, phone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [teacher.id, teacher.teacher_code, teacher.role, teacher.school_id, teacher.approved, teacher.email, teacher.phone, teacher.created_at, teacher.updated_at]
          );
        } else {
          const localDate = new Date(localTeacher.updated_at);
          const cloudDate = new Date(teacher.updated_at);
          
          if (cloudDate > localDate) {
            // Cloud is newer, update local
            await db.run(
              'UPDATE teachers SET teacher_code = ?, role = ?, school_id = ?, approved = ?, email = ?, phone = ?, updated_at = ? WHERE id = ?',
              [teacher.teacher_code, teacher.role, teacher.school_id, teacher.approved, teacher.email, teacher.phone, teacher.updated_at, teacher.id]
            );
          } else if (cloudDate < localDate) {
            // Local is newer, track for upload in next sync
            conflicts.push({
              entity: 'teacher',
              local: localTeacher,
              cloud: teacher
            });
          }
        }
      }
      
      // Sync students
      const { data: students, error: studentsError } = await supabase
        .from('students_cloud')
        .select('*');
      
      if (studentsError) throw studentsError;
      
      for (const student of students) {
        const localStudent = await db.get('SELECT * FROM students WHERE id = ?', [student.id]);
        
        if (!localStudent) {
          await db.run(
            'INSERT INTO students (id, student_code, class_id, school_id, first_name, last_name, dob, gender, parent_phone, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [student.id, student.student_code, student.class_id, student.school_id, student.first_name, student.last_name, student.dob, student.gender, student.parent_phone, student.active, student.created_at, student.updated_at]
          );
        } else {
          const localDate = new Date(localStudent.updated_at);
          const cloudDate = new Date(student.updated_at);
          
          if (cloudDate > localDate) {
            // Cloud is newer, update local
            await db.run(
              'UPDATE students SET student_code = ?, class_id = ?, school_id = ?, first_name = ?, last_name = ?, dob = ?, gender = ?, parent_phone = ?, active = ?, updated_at = ? WHERE id = ?',
              [student.student_code, student.class_id, student.school_id, student.first_name, student.last_name, student.dob, student.gender, student.parent_phone, student.active, student.updated_at, student.id]
            );
          } else if (cloudDate < localDate) {
            // Local is newer, track for upload in next sync
            conflicts.push({
              entity: 'student',
              local: localStudent,
              cloud: student
            });
          }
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
          const localDate = new Date(localRecord.local_updated_at);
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

      // Sync gamification leaderboards
      const { data: leaderboards, error: leaderboardsError } = await supabase
        .from('gamification_leaderboards')
        .select('*');

      if (leaderboardsError) throw leaderboardsError;

      for (const leaderboard of leaderboards) {
        const localLeaderboard = await db.get('SELECT * FROM gamification_leaderboards WHERE id = ?', [leaderboard.id]);

        if (!localLeaderboard) {
          await db.run(
            'INSERT INTO gamification_leaderboards (id, school_id, leaderboard, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
            [leaderboard.id, leaderboard.school_id, leaderboard.leaderboard, leaderboard.created_at, leaderboard.updated_at]
          );
        } else if (new Date(localLeaderboard.updated_at) < new Date(leaderboard.updated_at)) {
          await db.run(
            'UPDATE gamification_leaderboards SET leaderboard = ?, updated_at = ? WHERE id = ?',
            [leaderboard.leaderboard, leaderboard.updated_at, leaderboard.id]
          );
        }
      }

      // Sync gamification charts
      const { data: charts, error: chartsError } = await supabase
        .from('gamification_charts')
        .select('*');

      if (chartsError) throw chartsError;

      for (const chart of charts) {
        const localChart = await db.get('SELECT * FROM gamification_charts WHERE id = ?', [chart.id]);

        if (!localChart) {
          await db.run(
            'INSERT INTO gamification_charts (id, class_id, chart_data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
            [chart.id, chart.class_id, chart.chart_data, chart.created_at, chart.updated_at]
          );
        } else if (new Date(localChart.updated_at) < new Date(chart.updated_at)) {
          await db.run(
            'UPDATE gamification_charts SET chart_data = ?, updated_at = ? WHERE id = ?',
            [chart.chart_data, chart.updated_at, chart.id]
          );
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
      let totalCount = 0;
      let successCount = 0;
      let errorCount = 0;
      let errors = [];
      let syncedEntities = {
        schools: 0,
        classes: 0,
        teachers: 0,
        students: 0,
        attendance: 0,
        auditLogs: 0,
        planEvents: 0,
        usageCounters: 0
      };

      console.log('Starting comprehensive sync to Supabase...');
      
      // 1. Sync Schools FIRST (since other entities depend on them)
      console.log('Syncing schools...');
      const schools = await db.all('SELECT * FROM schools');
      totalCount += schools.length;
      
      // Use Promise.all for schools to make sure they're all synced before proceeding to dependent entities
      const schoolResults = await Promise.allSettled(
        schools.map(async (school) => {
          try {
            await this.syncSchool(school);
            return { success: true, id: school.id };
          } catch (err) {
            console.error(`Failed to sync school ${school.id}:`, err.message);
            return { success: false, id: school.id, error: err.message };
          }
        })
      );
      
      // Process school sync results
      const successfulSchoolIds = [];
      schoolResults.forEach(result => {
        if (result.value.success) {
          successCount++;
          syncedEntities.schools++;
          successfulSchoolIds.push(result.value.id);
        } else {
          errorCount++;
          errors.push({
            entity: 'school',
            id: result.value.id,
            error: result.value.error
          });
        }
      });
      
      // Wait a second to ensure schools are committed in Supabase
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // 2. Sync Classes - only for schools that were successfully synced
      console.log('Syncing classes...');
      const classes = await db.all('SELECT * FROM classes WHERE school_id IN (' + 
        successfulSchoolIds.map(() => '?').join(',') + ')', 
        [...successfulSchoolIds]
      );
      totalCount += classes.length;
      
      // Track successfully synced class IDs for student sync later
      const successfulClassIds = [];
      
      for (const cls of classes) {
        try {
          await this.syncClass(cls);
          successCount++;
          syncedEntities.classes++;
          successfulClassIds.push(cls.id);
        } catch (err) {
          console.error(`Failed to sync class ${cls.id}:`, err.message);
          errorCount++;
          errors.push({
            entity: 'class',
            id: cls.id,
            error: err.message
          });
        }
      }
      
      // Wait a moment to ensure classes are committed
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // 3. Sync Teachers - only for schools that were successfully synced
      console.log('Syncing teachers...');
      const teachers = await db.all('SELECT * FROM teachers WHERE school_id IN (' + 
        successfulSchoolIds.map(() => '?').join(',') + ')', 
        [...successfulSchoolIds]
      );
      totalCount += teachers.length;
      
      for (const teacher of teachers) {
        try {
          await this.syncTeacher(teacher);
          successCount++;
          syncedEntities.teachers++;
        } catch (err) {
          console.error(`Failed to sync teacher ${teacher.id}:`, err.message);
          errorCount++;
          errors.push({
            entity: 'teacher',
            id: teacher.id,
            error: err.message
          });
        }
      }
      
      // 4. Sync Students - only with valid school and class references
      console.log('Syncing students...');
      let studentsQuery = 'SELECT * FROM students WHERE school_id IN (' + 
        successfulSchoolIds.map(() => '?').join(',') + ')';
      let queryParams = [...successfulSchoolIds];
      
      if (successfulClassIds.length > 0) {
        studentsQuery += ' AND (class_id IS NULL OR class_id IN (' + 
          successfulClassIds.map(() => '?').join(',') + '))';
        queryParams = [...queryParams, ...successfulClassIds];
      } else {
        studentsQuery += ' AND class_id IS NULL';
      }
      
      const students = await db.all(studentsQuery, queryParams);
      totalCount += students.length;
      
      for (const student of students) {
        try {
          await this.syncStudent(student);
          successCount++;
          syncedEntities.students++;
        } catch (err) {
          console.error(`Failed to sync student ${student.id}:`, err.message);
          errorCount++;
          errors.push({
            entity: 'student',
            id: student.id,
            error: err.message
          });
        }
      }
      
      // 5. Sync Attendance - only with valid student references
      console.log('Syncing attendance...');
      const studentCodes = students.map(s => s.student_code);
      
      let attendanceQuery = 'SELECT * FROM attendance';
      if (studentCodes.length > 0) {
        attendanceQuery += ' WHERE student_code IN (' + 
          studentCodes.map(() => '?').join(',') + ')';
      } else {
        // No valid students to reference, skip attendance
        console.log('No valid students to reference, skipping attendance');
      }
      
      const attendanceRecords = studentCodes.length > 0 ? 
        await db.all(attendanceQuery, studentCodes) : [];
      totalCount += attendanceRecords.length;
      
      for (const record of attendanceRecords) {
        try {
          await this.syncAttendance(record);
          successCount++;
          syncedEntities.attendance++;
        } catch (err) {
          console.error(`Failed to sync attendance record ${record.id}:`, err.message);
          errorCount++;
          errors.push({
            entity: 'attendance',
            id: record.id,
            error: err.message
          });
        }
      }
      
      // 6. Sync Audit Logs
      console.log('Syncing audit logs...');
      const auditLogs = await db.all('SELECT * FROM audit_logs');
      totalCount += auditLogs.length;
      
      for (const log of auditLogs) {
        try {
          await this.syncAuditLog(log);
          successCount++;
          syncedEntities.auditLogs++;
        } catch (err) {
          console.error(`Failed to sync audit log ${log.id}:`, err.message);
          errorCount++;
          errors.push({
            entity: 'auditLog',
            id: log.id,
            error: err.message
          });
        }
      }
      
      // 7. Sync Plan Events - these should be linked to valid schools
      console.log('Syncing plan events...');
      const planEvents = await db.all('SELECT * FROM plan_events WHERE school_id IN (' + 
        successfulSchoolIds.map(() => '?').join(',') + ')', 
        [...successfulSchoolIds]
      );
      totalCount += planEvents.length;
      
      for (const event of planEvents) {
        try {
          await this.syncPlanEvent(event);
          successCount++;
          syncedEntities.planEvents++;
        } catch (err) {
          console.error(`Failed to sync plan event ${event.id}:`, err.message);
          errorCount++;
          errors.push({
            entity: 'planEvent',
            id: event.id,
            error: err.message
          });
        }
      }
      
      // 8. Sync Usage Counters - these should be linked to valid schools
      console.log('Syncing usage counters...');
      const usageCounters = await db.all('SELECT * FROM usage_counters WHERE school_id IN (' + 
        successfulSchoolIds.map(() => '?').join(',') + ')', 
        [...successfulSchoolIds]
      );
      totalCount += usageCounters.length;
      
      for (const counter of usageCounters) {
        try {
          await this.syncUsageCounter(counter);
          successCount++;
          syncedEntities.usageCounters++;
        } catch (err) {
          console.error(`Failed to sync usage counter ${counter.id}:`, err.message);
          errorCount++;
          errors.push({
            entity: 'usageCounter',
            id: counter.id,
            error: err.message
          });
        }
      }

      // 9. Sync Gamification Leaderboards
      console.log('Syncing gamification leaderboards...');
      const leaderboards = await db.all('SELECT * FROM gamification_leaderboards');
      totalCount += leaderboards.length;

      for (const leaderboard of leaderboards) {
        try {
          await this.syncGamificationLeaderboard(leaderboard);
          successCount++;
          syncedEntities.gamification_leaderboards++;
        } catch (err) {
          console.error(`Failed to sync gamification leaderboard ${leaderboard.id}:`, err.message);
          errorCount++;
          errors.push({
            entity: 'gamification_leaderboard',
            id: leaderboard.id,
            error: err.message
          });
        }
      }

      // 10. Sync Gamification Charts
      console.log('Syncing gamification charts...');
      const charts = await db.all('SELECT * FROM gamification_charts');
      totalCount += charts.length;

      for (const chart of charts) {
        try {
          await this.syncGamificationChart(chart);
          successCount++;
          syncedEntities.gamification_charts++;
        } catch (err) {
          console.error(`Failed to sync gamification chart ${chart.id}:`, err.message);
          errorCount++;
          errors.push({
            entity: 'gamification_chart',
            id: chart.id,
            error: err.message
          });
        }
      }
      
      console.log('Sync completed. Results:', {
        total: totalCount,
        success: successCount,
        failed: errorCount,
        byEntity: syncedEntities
      });
      
      return { 
        success: errorCount === 0,
        total: totalCount,
        synced: successCount,
        failed: errorCount,
        by_entity: syncedEntities,
        errors: errors.length > 0 ? errors : undefined
      };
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

export { supabase };
export default SupabaseService;