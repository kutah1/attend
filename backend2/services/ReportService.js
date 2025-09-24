import { getDbConnection } from '../config/db.js';
import { createObjectCsvStringifier } from 'csv-writer';
import csvParser from 'csv-parser';
import { Readable } from 'stream';
import { v4 as uuidv4 } from 'uuid';

class ReportService {
  static async getClassReport(classId, fromDate, toDate) {
    const db = await getDbConnection();
    
    try {
      // Validate the class exists
      const classRecord = await db.get('SELECT * FROM classes WHERE id = ?', [classId]);
      
      if (!classRecord) {
        throw new Error('Class not found');
      }
      
      // Get all students in this class
      const students = await db.all('SELECT * FROM students WHERE class_id = ?', [classId]);
      
      // Calculate date ranges
      const startDate = fromDate || new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];
      const endDate = toDate || new Date().toISOString().split('T')[0];
      
      // Get attendance for all students in this class in date range
      const attendanceRecords = await db.all(`
        SELECT a.*, s.id as student_id
        FROM attendance a
        JOIN students s ON a.student_code = s.student_code
        WHERE s.class_id = ? AND a.date BETWEEN ? AND ?
        ORDER BY a.date, s.id
      `, [classId, startDate, endDate]);
      
      // Calculate statistics for each student
      const studentStats = {};
      students.forEach(student => {
        studentStats[student.student_code] = {
          student_code: student.student_code,
          present: 0,
          absent: 0,
          late: 0,
          total_days: 0,
          attendance_rate: 0
        };
      });
      
      // Process attendance records
      attendanceRecords.forEach(record => {
        const stats = studentStats[record.student_code];
        stats[record.status]++;
        stats.total_days++;
      });
      
      // Calculate attendance rates
      Object.values(studentStats).forEach(stats => {
        if (stats.total_days > 0) {
          // Count 'late' as half-present for attendance rate
          stats.attendance_rate = ((stats.present + (stats.late / 2)) / stats.total_days * 100).toFixed(2);
        }
      });
      
      return {
        class_id: classId,
        class_name: classRecord.name,
        date_range: { from: startDate, to: endDate },
        student_stats: Object.values(studentStats),
        class_average: this.calculateClassAverage(Object.values(studentStats))
      };
    } catch (error) {
      console.error('Error generating class report:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async getStudentReport(studentId) {
    const db = await getDbConnection();
    
    try {
      // Validate the student exists
      const student = await db.get('SELECT * FROM students WHERE id = ?', [studentId]);
      
      if (!student) {
        throw new Error('Student not found');
      }
      
      // Get class info
      const classRecord = await db.get('SELECT * FROM classes WHERE id = ?', [student.class_id]);
      
      // Get all attendance records for this student
      const attendanceRecords = await db.all(`
        SELECT a.*, t.role as teacher_role
        FROM attendance a
        JOIN teachers t ON a.teacher_code = t.teacher_code
        WHERE a.student_code = ?
        ORDER BY a.date DESC
      `, [student.student_code]);
      
      // Calculate statistics
      const stats = {
        present: 0,
        absent: 0,
        late: 0,
        total_days: attendanceRecords.length,
        attendance_rate: 0
      };
      
      attendanceRecords.forEach(record => {
        stats[record.status]++;
      });
      
      if (stats.total_days > 0) {
        // Count 'late' as half-present for attendance rate
        stats.attendance_rate = ((stats.present + (stats.late / 2)) / stats.total_days * 100).toFixed(2);
      }
      
      return {
        student_code: student.student_code,
        student_id: student.id,
        class_name: classRecord.name,
        attendance_records: attendanceRecords,
        stats
      };
    } catch (error) {
      console.error('Error generating student report:', error);
      throw error;
    } finally {
      await db.close();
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
      
      // Get students in class
      const students = await db.all('SELECT * FROM students WHERE class_id = ?', [classId]);
      
      // Calculate date ranges
      const startDate = fromDate || new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0];
      const endDate = toDate || new Date().toISOString().split('T')[0];
      
      // Get attendance records
      const attendanceRecords = await db.all(`
        SELECT a.*, s.id as student_id
        FROM attendance a
        JOIN students s ON a.student_code = s.student_code
        WHERE s.class_id = ? AND a.date BETWEEN ? AND ?
        ORDER BY a.date, s.student_code
      `, [classId, startDate, endDate]);
      
      // Format data for CSV export
      const csvData = attendanceRecords.map(record => ({
        date: record.date,
        student_code: record.student_code,
        status: record.status,
        marked_by: record.teacher_code,
        updated_at: record.updated_at
      }));
      
      // Generate CSV
      const csvStringifier = createObjectCsvStringifier({
        header: [
          { id: 'date', title: 'DATE' },
          { id: 'student_code', title: 'STUDENT_CODE' },
          { id: 'status', title: 'STATUS' },
          { id: 'marked_by', title: 'MARKED_BY' },
          { id: 'updated_at', title: 'UPDATED_AT' }
        ]
      });
      
      const headerString = csvStringifier.getHeaderString();
      const recordsString = csvStringifier.stringifyRecords(csvData);
      
      return {
        filename: `attendance_class_${classRecord.name}_${startDate}_to_${endDate}.csv`,
        content: headerString + recordsString
      };
    } catch (error) {
      console.error('Error generating CSV export:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  static async importCsv(csvContent, schoolId) {
    const db = await getDbConnection();
    
    try {
      // Create readable stream from CSV content
      const stream = Readable.from([csvContent]);
      
      const records = [];
      
      // Parse CSV
      await new Promise((resolve, reject) => {
        stream
          .pipe(csvParser())
          .on('data', (data) => records.push(data))
          .on('end', resolve)
          .on('error', reject);
      });
      
      // Begin transaction
      await db.run('BEGIN TRANSACTION');
      
      // Process each record
      let imported = 0;
      let errors = [];
      
      for (const record of records) {
        try {
          // Validate record format
          if (!record.DATE || !record.STUDENT_CODE || !record.STATUS || !record.MARKED_BY) {
            errors.push({
              record,
              error: 'Missing required fields (DATE, STUDENT_CODE, STATUS, MARKED_BY)'
            });
            continue;
          }
          
          // Validate student exists
          const student = await db.get(
            'SELECT * FROM students WHERE student_code = ?', 
            [record.STUDENT_CODE]
          );
          
          if (!student) {
            errors.push({
              record,
              error: `Student with code ${record.STUDENT_CODE} not found`
            });
            continue;
          }
          
          // Validate teacher exists
          const teacher = await db.get(
            'SELECT * FROM teachers WHERE teacher_code = ?',
            [record.MARKED_BY]
          );
          
          if (!teacher) {
            errors.push({
              record,
              error: `Teacher with code ${record.MARKED_BY} not found`
            });
            continue;
          }
          
          // Validate status
          if (!['present', 'absent', 'late'].includes(record.STATUS.toLowerCase())) {
            errors.push({
              record,
              error: `Invalid status '${record.STATUS}'. Must be present, absent, or late`
            });
            continue;
          }
          
          // Check if there's an existing record for this student on this date
          const existingRecord = await db.get(
            'SELECT * FROM attendance WHERE student_code = ? AND date = ?',
            [record.STUDENT_CODE, record.DATE]
          );
          
          if (existingRecord) {
            // Save old record to audit log before updating
            await db.run(
              'INSERT INTO audit_logs (id, school_id, actor, action, details) VALUES (?, ?, ?, ?, ?)',
              [
                uuidv4(),
                schoolId,
                record.MARKED_BY,
                'IMPORT_UPDATE_ATTENDANCE',
                JSON.stringify({
                  old_record: existingRecord,
                  new_status: record.STATUS.toLowerCase(),
                  source: 'csv_import'
                })
              ]
            );
            
            // Update existing record
            await db.run(
              'UPDATE attendance SET status = ?, teacher_code = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              [record.STATUS.toLowerCase(), record.MARKED_BY, existingRecord.id]
            );
          } else {
            // Create new record
            await db.run(
              'INSERT INTO attendance (id, student_code, teacher_code, date, status) VALUES (?, ?, ?, ?, ?)',
              [
                uuidv4(),
                record.STUDENT_CODE,
                record.MARKED_BY,
                record.DATE,
                record.STATUS.toLowerCase()
              ]
            );
          }
          
          imported++;
        } catch (err) {
          console.error('Error importing record:', err);
          errors.push({
            record,
            error: err.message
          });
        }
      }
      
      // Commit transaction
      await db.run('COMMIT');
      
      return {
        imported,
        errors,
        total: records.length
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