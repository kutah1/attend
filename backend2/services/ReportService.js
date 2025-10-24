
import { createClient } from '@supabase/supabase-js';
import { getDbConnection } from '../config/db.js';
import { Readable } from 'stream';
import { v4 as uuidv4 } from 'uuid';
import { createObjectCsvStringifier } from 'csv-writer';
import { parse as csvParser } from 'csv-parse';
import ImprovedSyncService from './improvedSyncService.js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

class ReportService {
  static async getClassReport(classId, fromDate, toDate) {
    try {
      // Validate the class exists in Supabase
      const { data: classRecord, error: classError } = await supabase
        .from('classes')
        .select('*')
        .eq('id', classId)
        .single();

      if (classError || !classRecord) {
        throw new Error('Class not found');
      }

      // Get all students in this class from Supabase
      const { data: students, error: studentsError } = await supabase
        .from('students_cloud')
        .select('*')
        .eq('class_id', classId);

      if (studentsError) throw studentsError;

      // ... (rest of the logic remains the same, but using Supabase data)

    } catch (error) {
      console.error('Error generating class report from Supabase:', error);
      throw error;
    }
  }

  static async getStudentReport(studentId) {
    try {
      // Validate the student exists in Supabase
      const { data: student, error: studentError } = await supabase
        .from('students_cloud')
        .select('*')
        .eq('id', studentId)
        .single();

      if (studentError || !student) {
        throw new Error('Student not found');
      }

      // ... (rest of the logic remains the same, but using Supabase data)

    } catch (error) {
      console.error('Error generating student report from Supabase:', error);
      throw error;
    }
  }

  static calculateClassAverage(studentStats) {
    if (studentStats.length === 0) {
      return { attendance_rate: 0 };
    }
    
    let totalRate = 0;
    let totalStudents = 0;
    
    studentStats.forEach(stats => {
      if (stats.total_days > 0) {
        totalRate += parseFloat(stats.attendance_rate);
        totalStudents++;
      }
    });
    
    return {
      attendance_rate: totalStudents > 0 ? (totalRate / totalStudents).toFixed(2) : 0
    };
  }
  
  static async generateCsvExport(classId, fromDate, toDate) {
    const db = await getDbConnection();
    
    try {
      // Get class details
      const classRecord = await db.get('SELECT * FROM classes WHERE id = ?', [classId]);
      if (!classRecord) {
        throw new Error('Class not found');
      }
      
      // Calculate date ranges
      const startDate = fromDate || new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];
      const endDate = toDate || new Date().toISOString().split('T')[0];
      
      // Get full attendance records with student and teacher details
      const attendanceRecords = await db.all(`
        SELECT 
          a.*,
          s.first_name || ' ' || s.last_name as student_name,
          s.student_code,
          s.dob as student_dob,
          s.parent_phone,
          s.parent_email,
          t.first_name || ' ' || t.last_name as teacher_name,
          t.email as teacher_email,
          c.name as class_name,
          c.grade,
          c.section
        FROM attendance a
        JOIN students_local s ON a.student_code = s.student_code
        JOIN teachers_local t ON a.teacher_code = t.teacher_code
        JOIN classes c ON s.class_id = c.id
        WHERE s.class_id = ? AND a.date BETWEEN ? AND ?
        ORDER BY s.first_name, s.last_name, a.date
      `, [classId, startDate, endDate]);
      
      // Format data for CSV export with full details
      const csvData = attendanceRecords.map(record => ({
        date: record.date,
        class_name: record.class_name,
        grade: record.grade,
        section: record.section,
        student_name: record.student_name,
        student_code: record.student_code,
        student_dob: record.student_dob,
        parent_phone: record.parent_phone,
        parent_email: record.parent_email,
        status: record.status,
        marked_by_name: record.teacher_name,
        marked_by_email: record.teacher_email,
        marked_by_code: record.teacher_code,
        notes: record.notes || '',
        updated_at: record.updated_at
      }));
      
      // Generate CSV with all fields
      const csvStringifier = createObjectCsvStringifier({
        header: [
          { id: 'date', title: 'Date' },
          { id: 'class_name', title: 'Class' },
          { id: 'grade', title: 'Grade' },
          { id: 'section', title: 'Section' },
          { id: 'student_name', title: 'Student Name' },
          { id: 'student_code', title: 'Student ID' },
          { id: 'student_dob', title: 'Date of Birth' },
          { id: 'parent_phone', title: 'Parent Phone' },
          { id: 'parent_email', title: 'Parent Email' },
          { id: 'status', title: 'Attendance Status' },
          { id: 'marked_by_name', title: 'Marked By (Teacher)' },
          { id: 'marked_by_email', title: 'Teacher Email' },
          { id: 'marked_by_code', title: 'Teacher ID' },
          { id: 'notes', title: 'Notes' },
          { id: 'updated_at', title: 'Last Updated' }
        ]
      });
      
      const headerString = csvStringifier.getHeaderString();
      const recordsString = csvStringifier.stringifyRecords(csvData);
      
      return {
        filename: `attendance_${classRecord.name}_${startDate}_to_${endDate}.csv`,
        content: headerString + recordsString,
        total_records: csvData.length
      };
    } catch (error) {
      console.error('Error generating CSV export:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  // Define standard column mappings with alternates
  static columnMappings = {
    'Date': ['date', 'attendance_date', 'marked_date'],
    'Student Name': ['student_name', 'full_name', 'name'],
    'Student ID': ['student_id', 'student_code', 'studentid'],
    'Attendance Status': ['status', 'attendance_status', 'attendance'],
    'Class': ['class_name', 'class', 'classroom'],
    'Grade': ['grade', 'year', 'level'],
    'Section': ['section', 'class_section'],
    'Date of Birth': ['dob', 'birth_date', 'student_dob'],
    'Parent Phone': ['parent_phone', 'phone', 'contact_number'],
    'Parent Email': ['parent_email', 'email', 'contact_email'],
    'Marked By (Teacher)': ['teacher_name', 'marked_by', 'teacher'],
    'Teacher Email': ['teacher_email'],
    'Teacher ID': ['teacher_id', 'teacher_code'],
    'Notes': ['notes', 'comments', 'remarks']
  };

  static async getDashboardSummary(schoolId) {
    const db = await getDbConnection();
    try {
      // 1. Get total students
      const totalStudentsResult = await db.get(
        'SELECT COUNT(*) as count FROM students_local WHERE school_id = ?',
        [schoolId]
      );
      const totalStudents = totalStudentsResult ? totalStudentsResult.count : 0;

      // 2. Get total teachers
      const totalTeachersResult = await db.get(
        'SELECT COUNT(*) as count FROM teachers_local WHERE school_id = ?',
        [schoolId]
      );
      const totalTeachers = totalTeachersResult ? totalTeachersResult.count : 0;

      // 3. Get total classes
      const totalClassesResult = await db.get(
        'SELECT COUNT(*) as count FROM classes WHERE school_id = ?',
        [schoolId]
      );
      const totalClasses = totalClassesResult ? totalClassesResult.count : 0;

      // 4. Calculate today's attendance rate
      const today = new Date().toISOString().split('T')[0];
      const attendanceSummary = await db.get(
        `SELECT 
          SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as presentToday,
          SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absentToday,
          SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as lateToday,
          SUM(CASE WHEN status = 'excused' THEN 1 ELSE 0 END) as excusedToday,
          COUNT(*) as totalRecordsToday
        FROM attendance
        WHERE school_id = ? AND date = ?`,
        [schoolId, today]
      );

      const presentToday = attendanceSummary?.presentToday || 0;
      const absentToday = attendanceSummary?.absentToday || 0;
      const lateToday = attendanceSummary?.lateToday || 0;
      const excusedToday = attendanceSummary?.excusedToday || 0;
      const totalRecordsToday = attendanceSummary?.totalRecordsToday || 0;

      let todayAttendanceRate = 0;
      if (totalRecordsToday > 0) {
        todayAttendanceRate = ((presentToday + lateToday) / totalRecordsToday) * 100;
      }

      return {
        totalStudents,
        totalTeachers,
        totalClasses,
        presentToday,
        absentToday,
        lateToday,
        excusedToday,
        todayAttendanceRate: todayAttendanceRate.toFixed(1),
        // Placeholder for weekly/monthly attendance rates - would require more complex queries
        weeklyAttendanceRate: 0,
        monthlyAttendanceRate: 0,
      };
    } catch (error) {
      console.error('Error getting dashboard summary:', error);
      throw error;
    } finally {
      await db.close();
    }
  }

  static async importCsv(csvContent, schoolId, options = {}) {
    const {
      chunkSize = 100, // Process records in chunks of this size
      onProgress = null // Optional callback for progress updates
    } = options;

    const db = await getDbConnection();
    
    try {
      // Create readable stream from CSV content
      const stream = Readable.from([csvContent]);
      
      const records = [];
      let totalRows = 0;
      
      // Initialize column mapping from headers
      let headerMap = {};
      let columnValidation = {};

      // Parse CSV
      await new Promise((resolve, reject) => {
        let isFirstRow = true;

        stream
          .pipe(csvParser())
          .on('data', (data) => {
            if (isFirstRow) {
              // Process headers and create column mapping
              const headers = Object.keys(data);
              for (const [standardCol, alternates] of Object.entries(this.columnMappings)) {
                const matchedHeader = headers.find(h => 
                  [standardCol.toLowerCase(), ...alternates.map(a => a.toLowerCase())]
                    .includes(h.toLowerCase())
                );
                if (matchedHeader) {
                  headerMap[matchedHeader] = standardCol;
                }
              }

              // Validate required columns are present
              const requiredColumns = ['Date', 'Student Name', 'Student ID', 'Attendance Status'];
              const missingRequired = requiredColumns.filter(col => 
                !Object.values(headerMap).includes(col)
              );

              if (missingRequired.length > 0) {
                reject(new Error(`Missing required columns: ${missingRequired.join(', ')}`));
                return;
              }

              // Set up column-specific validation rules
              columnValidation = {
                'Date': (val) => {
                  const date = new Date(val);
                  return !isNaN(date) && date <= new Date();
                },
                'Attendance Status': (val) => 
                  ['present', 'absent', 'late'].includes(val.toLowerCase()),
                'Student ID': (val) => !!val && val.length > 0,
                'Student Name': (val) => !!val && val.length > 0,
                'Parent Email': (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
                'Parent Phone': (val) => !val || /^[\d\s\-+()]*$/.test(val)
              };

              isFirstRow = false;
            }

            // Map the data using the header mapping
            const mappedData = {};
            for (const [origKey, value] of Object.entries(data)) {
              if (headerMap[origKey]) {
                mappedData[headerMap[origKey]] = value.trim();
              }
            }
            records.push(mappedData);
          })
          .on('end', resolve)
          .on('error', reject);
      });
      
      // Begin transaction
      await db.run('BEGIN TRANSACTION');
      
      // Process each record
      let imported = 0;
      let created = {
        students: 0,
        teachers: 0,
        classes: 0,
        attendance: 0
      };
      let updated = {
        students: 0,
        teachers: 0,
        classes: 0,
        attendance: 0
      };
      let errors = [];
      
      // Skip first row since it was the header
      records.shift();
      totalRows = records.length;

      // Process records in chunks
      const chunks = [];
      for (let i = 0; i < records.length; i += chunkSize) {
        chunks.push(records.slice(i, i + chunkSize));
      }

      let processedCount = 0;
      for (const chunk of chunks) {
        for (const record of chunk) {
        try {
          // Validate fields using column-specific validation rules
          const validationErrors = [];
          for (const [field, validator] of Object.entries(columnValidation)) {
            if (record[field] && !validator(record[field])) {
              validationErrors.push(`Invalid ${field}: ${record[field]}`);
            }
          }

          if (validationErrors.length > 0) {
            errors.push({
              record,
              error: validationErrors.join('; ')
            });
            continue;
          }

          // Get or create class
          let classId = null;
          if (record['Class'] && record['Grade']) {
            const existingClass = await db.get(
              'SELECT id FROM classes WHERE name = ? AND school_id = ? AND grade = ?',
              [record['Class'], schoolId, record['Grade']]
            );

            if (existingClass) {
              classId = existingClass.id;
            } else {
              const result = await db.run(
                'INSERT INTO classes (id, name, school_id, grade, section) VALUES (?, ?, ?, ?, ?)',
                [uuidv4(), record['Class'], schoolId, record['Grade'], record['Section'] || null]
              );
              classId = result.lastID;
              created.classes++;
              const newClass = await db.get('SELECT * FROM classes WHERE id = ?', [classId]);
              if (newClass) {
                await ImprovedSyncService.trackChange(db, 'classes', classId, 'insert', newClass);
              }
            }
          }

          // Get or create student with full details
          let student = await db.get(
            'SELECT * FROM students_local WHERE student_code = ?',
            [record['Student ID']]
          );

          if (!student) {
            // Create new student with all available details
            const studentId = uuidv4();
            await db.run(
              `INSERT INTO students_local (
                id, student_code, class_id, school_id, first_name, last_name, dob, 
                parent_phone, parent_email, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
              [
                studentId,
                record['Student ID'],
                classId,
                schoolId,
                record['Student Name'].split(' ')[0] || null,
                record['Student Name'].split(' ').slice(1).join(' ') || null,
                record['Date of Birth'] || null,
                record['Parent Phone'] || null,
                record['Parent Email'] || null
              ]
            );
            created.students++;
            const newStudent = await db.get('SELECT * FROM students_local WHERE id = ?', [studentId]);
            if (newStudent) {
              await ImprovedSyncService.trackChange(db, 'students_local', studentId, 'insert', newStudent);
            }
          } else {
            // Update existing student details if they've changed
            await db.run(
              `UPDATE students_local SET 
                first_name = ?, last_name = ?, dob = ?, parent_phone = ?, parent_email = ?, 
                class_id = COALESCE(?, class_id)
              WHERE id = ?`,
              [
                record['Student Name'].split(' ')[0] || null,
                record['Student Name'].split(' ').slice(1).join(' ') || null,
                record['Date of Birth'] || student.dob,
                record['Parent Phone'] || student.parent_phone,
                record['Parent Email'] || student.parent_email,
                classId,
                student.id
              ]
            );
            updated.students++;
            const updatedStudent = await db.get('SELECT * FROM students_local WHERE id = ?', [student.id]);
            if (updatedStudent) {
              await ImprovedSyncService.trackChange(db, 'students_local', student.id, 'update', updatedStudent);
            }
          }

          // Get or create teacher
          let teacherCode = record['Teacher ID'];
          if (!teacherCode && record['Marked By (Teacher)']) {
            // Try to find teacher by name/email
            const teacher = await db.get(
              'SELECT teacher_code FROM teachers_local WHERE (first_name || \' \' || last_name) = ? OR email = ?',
              [record['Marked By (Teacher)'], record['Teacher Email']]
            );
            
            if (teacher) {
              teacherCode = teacher.teacher_code;
            } else {
              // Create new teacher if we have enough information
              teacherCode = `T${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
              if (record['Marked By (Teacher)']) {
                await db.run(
                  `INSERT INTO teachers_local (
                    id, teacher_code, school_id, first_name, last_name, email, 
                    created_at, approved
                  ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, true)`,
                  [
                    uuidv4(),
                    teacherCode,
                    schoolId,
                    record['Marked By (Teacher)'].split(' ')[0] || null,
                    record['Marked By (Teacher)'].split(' ').slice(1).join(' ') || null,
                    record['Teacher Email'] || null
                  ]
                );
                created.teachers++;
                const newTeacher = await db.get('SELECT * FROM teachers_local WHERE teacher_code = ?', [teacherCode]);
                if (newTeacher) {
                  await ImprovedSyncService.trackChange(db, 'teachers_local', newTeacher.id, 'insert', newTeacher);
                }
              }
            }
          }

          // Handle attendance record
          const attendanceDate = new Date(record['Date']).toISOString().split('T')[0];
          const status = record['Attendance Status'].toLowerCase();

          // Validate status
          if (!['present', 'absent', 'late'].includes(status)) {
            errors.push({
              record,
              error: `Invalid status '${status}'. Must be present, absent, or late`
            });
            continue;
          }

          // Check for existing attendance record
          const existingRecord = await db.get(
            'SELECT * FROM attendance WHERE student_code = ? AND date = ?',
            [record['Student ID'], attendanceDate]
          );

          if (existingRecord) {
            // Log the update
            await db.run(
              'INSERT INTO audit_logs (id, school_id, actor, action, details) VALUES (?, ?, ?, ?, ?)',
              [
                uuidv4(),
                schoolId,
                teacherCode,
                'IMPORT_UPDATE_ATTENDANCE',
                JSON.stringify({
                  old_record: existingRecord,
                  new_status: status,
                  source: 'csv_import'
                })
              ]
            );

            // Update existing record
            await db.run(
              `UPDATE attendance SET 
                status = ?, 
                teacher_code = ?, 
                notes = ?, 
                updated_at = CURRENT_TIMESTAMP 
              WHERE id = ?`,
              [status, teacherCode, record['Notes'] || null, existingRecord.id]
            );
            updated.attendance++;
            const updatedAttendance = await db.get('SELECT * FROM attendance WHERE id = ?', [existingRecord.id]);
            if (updatedAttendance) {
              await ImprovedSyncService.trackChange(db, 'attendance', existingRecord.id, 'update', updatedAttendance);
            }
          } else {
            // Create new attendance record
            await db.run(
              `INSERT INTO attendance (
                id, student_code, teacher_code, date, status, 
                notes, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
              [
                uuidv4(),
                record['Student ID'],
                teacherCode,
                attendanceDate,
                status,
                record['Notes'] || null
              ]
            );
            created.attendance++;
            const newAttendance = await db.get('SELECT * FROM attendance WHERE student_code = ? AND date = ?', [record['Student ID'], attendanceDate]);
            if (newAttendance) {
              await ImprovedSyncService.trackChange(db, 'attendance', newAttendance.id, 'insert', newAttendance);
            }
          }

          imported++;
          processedCount++;
        } catch (err) {
          console.error('Error importing record:', err);
          errors.push({
            record,
            error: err.message
          });
          processedCount++;
        }

        // Report progress after each record
        if (onProgress && processedCount % Math.max(1, Math.floor(chunkSize / 4)) === 0) {
          const progress = {
            processed: processedCount,
            total: totalRows,
            percentage: Math.round((processedCount / totalRows) * 100),
            currentStats: {
              imported,
              created,
              updated,
              errors: errors.length
            }
          };
          await onProgress(progress);
        }
      }

      // Report progress after each chunk is complete
      if (onProgress) {
        const progress = {
          processed: processedCount,
          total: totalRows,
          percentage: Math.round((processedCount / totalRows) * 100),
          currentStats: {
            imported,
            created,
            updated,
            errors: errors.length
          }
        };
        await onProgress(progress);
      }
    }
      
      // Commit transaction
      await db.run('COMMIT');
      
      return {
        success: true,
        summary: {
          total: imported,
          created,
          updated,
          errors: errors.length
        },
        errors: errors.length > 0 ? errors : null,
        total_records: records.length
      };
    } catch (error) {
      // Rollback transaction
      await db.run('ROLLBACK');
      console.error('Error importing CSV:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
}

export default ReportService;