
import Attendance from '../models/Attendance.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import AuditLog from '../models/AuditLog.js';
import UsageCounterService from '../services/usageCounterService.js';
import ConflictResolver from '../services/conflictResolver.js';

import { withTransaction } from '../utils/dbHelpers.js';
import { getCurrentTimestamp } from '../utils/sqliteHelpers.js';

export const markAttendance = async (req, res) => {
  try {
    const { student_code, status, date, class_id } = req.body;
    const teacher_code = req.user.teacher_code; // Get from auth token
    const school_id = req.user.school_id;     // Get from auth token
    const local_updated_at = req.body.local_updated_at || getCurrentTimestamp();

    // Validate input
    if (!student_code || !status || !date || !teacher_code || !school_id) {
      return res.status(400).json({
        error: 'Student code, status, date, teacher code, and school ID are required'
      });
    }    
    if (!['present', 'absent', 'late', 'excused'].includes(status)) {
      return res.status(400).json({ 
        error: 'Status must be one of: present, absent, late, excused' 
      });
    }

    // Do all operations in a transaction
    await withTransaction(async (db) => {
      // Check if school has exceeded attendance records limit
      const hasExceededLimit = await UsageCounterService.hasExceededLimit(db, school_id, 'attendance_records_marked');
      if (hasExceededLimit) {
        throw new Error('Monthly attendance records limit exceeded. Please upgrade your plan.');
      }
    
        // Verify student exists
        const student = await Student.findByCode(student_code);
        if (!student) {
          return res.status(404).json({ error: 'Student not found' });
        }
        // Ensure student belongs to the authenticated user's school
        if (student.school_id !== school_id) {
          return res.status(403).json({ error: 'Access denied. Student does not belong to your school.' });
        }
    
        // Verify teacher exists and is approved
        const teacher = await Teacher.findByTeacherCodeAndSchoolId(teacher_code, school_id);
        if (!teacher) {
          return res.status(404).json({ error: 'Teacher not found' });
        }
        // Ensure teacher belongs to the authenticated user's school
        if (teacher.school_id !== school_id) {
          return res.status(403).json({ error: 'Access denied. Teacher does not belong to your school.' });
        }    
    if (!teacher.approved) {
      return res.status(403).json({ error: 'Teacher is not approved' });
    }
    
    try {
      // Mark attendance
      const attendanceResult = await Attendance.markAttendance(db, {
        student_code,
        teacher_code,
        date,
        status,
        school_id: school_id,
        class_id: class_id,
        local_updated_at,
        // Default values for new records
        server_updated_at: null,
        approved_by: null,
        conflict_version: 0,
        is_deleted: 0
      });
    } catch (validationError) {
      if (validationError.message.includes('Invalid date format') ||
          validationError.message.includes('Cannot mark attendance for future dates') ||
          validationError.message.includes('Cannot mark attendance for dates older than 30 days') ||
          validationError.message.includes('Invalid attendance status')) {
        return res.status(400).json({ error: validationError.message });
      }
      throw validationError; // Re-throw other errors to be caught by the outer catch
    }
    
    // Check if there's a conflict
    if (attendanceResult.conflict) {
      return res.status(409).json({
        error: 'conflict',
        current: attendanceResult.current
      });
    }
    
    // Increment attendance records marked counter
    await UsageCounterService.incrementCounter(db, school_id, 'attendance_records_marked', 1);

    res.status(200).json(attendanceResult);
  });
  } catch (error) {
    console.error('Error in markAttendance:', error);
    res.status(500).json({ error: 'Failed to mark attendance' });
  }
};

export const markBulkAttendance = async (req, res) => {
  try {
    const { records, date, class_id, local_updated_at } = req.body;
    const teacher_code = req.user.teacher_code; // Get from auth token
    const school_id = req.user.school_id;     // Get from auth token

    // Validate input
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: 'Records must be a non-empty array' });
    }

    if (!teacher_code || !school_id) {
      return res.status(400).json({ error: 'Teacher code and School ID are required from authentication token' });
    }    
    // Verify teacher exists and is approved
    const teacher = await Teacher.findByTeacherCodeAndSchoolId(teacher_code, school_id);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }
    
    if (!teacher.approved) {
      return res.status(403).json({ error: 'Teacher is not approved' });
    }

    // Check if school has exceeded attendance records limit
    // We check against the total number of records to be marked
    const hasExceededLimit = await UsageCounterService.hasExceededLimit(school_id, 'attendance_records_marked');
    if (hasExceededLimit) {
      return res.status(403).json({ 
        error: 'Monthly attendance records limit exceeded. Please upgrade your plan.' 
      });
    }
    
        // Validate the date for all records
    const attendanceDate = new Date(date);
    if (isNaN(attendanceDate.getTime())) {
      return res.status(400).json({ error: 'Invalid date format. Please use YYYY-MM-DD format' });
    }

    // Validate date is not in future
    const currentDate = new Date();
    if (attendanceDate > currentDate) {
      return res.status(400).json({ error: 'Cannot mark attendance for future dates' });
    }

    // Validate date is not too old
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    if (attendanceDate < thirtyDaysAgo) {
      return res.status(400).json({ error: 'Cannot mark attendance for dates older than 30 days' });
    }

    // Validate each record and ensure student belongs to the school
    for (const record of records) {
      // Basic validation
      if (!record.student_code || !record.status) {
        return res.status(400).json({
          error: 'Each record must include student_code and status'
        });
      }

      // Validate status
      if (!['present', 'absent', 'late', 'excused'].includes(record.status)) {
        return res.status(400).json({
          error: `Invalid status "${record.status}" for student ${record.student_code}. Must be one of: present, absent, late, excused`
        });
      }

      // Verify student exists and belongs to the authenticated user's school
      const student = await Student.findByCode(record.student_code);
      if (!student) {
        return res.status(404).json({ error: `Student with code ${record.student_code} not found.` });
      }
      if (student.school_id !== school_id) {
        return res.status(403).json({ error: `Access denied. Student ${record.student_code} does not belong to your school.` });
      }

      // Check for duplicate student codes in the batch
      const duplicates = records.filter(r => r.student_code === record.student_code);
      if (duplicates.length > 1) {
        return res.status(400).json({
          error: `Duplicate attendance record for student ${record.student_code} in the batch`
        });
      }
    }    
    // Mark attendance for all students within a transaction
    const { results, conflicts } = await withTransaction(async (db) => {
      const results = [];
      const conflicts = [];
    
      for (const record of records) {
        const result = await Attendance.markAttendance(db, {
          student_code: record.student_code,
          teacher_code,
          date,
          status: record.status,
          school_id,
          class_id,
          local_updated_at,
          server_updated_at: null,
          approved_by: null,
          conflict_version: 0,
          is_deleted: 0
        });
      
        if (result.conflict) {
          conflicts.push({
            student_code: record.student_code,
            conflict: result.current
          });
        } else {
          results.push(result);
        }
      }

      // Increment attendance records marked counter for successful records
      if (results.length > 0) {
        await UsageCounterService.incrementCounter(db, school_id, 'attendance_records_marked', results.length);
      }

      return { results, conflicts };
    });
    
    // Log the action
    await AuditLog.log({
      school_id,
      actor: req.user.id, // Use the actual authenticated user ID
      action: 'BULK_MARK_ATTENDANCE',
      details: { 
        date,
        count: records.length,
        conflicts: conflicts.length
      }
    });
    
        // If there are conflicts, return 409 with conflict details
        if (conflicts.length > 0) {
          return res.status(409).json({
            error: 'conflict',
            success_count: results.length,
            conflicts
          });
        }
    
        res.status(200).json(results);  } catch (error) {
    console.error('Error in markBulkAttendance:', error);
    res.status(500).json({ error: 'Failed to mark bulk attendance' });
  }
};

export const getAttendance = async (req, res) => {
  try {
    const { class_id, date, student_code } = req.query;
    const school_id = req.user.school_id; // Get school_id from auth token

    // At least one filter is required
    if (!class_id && !date && !student_code) {
      return res.status(400).json({
        error: 'At least one filter (class_id, date, or student_code) is required'
      });
    }

    const filters = { class_id, date, student_code, school_id }; // Add school_id to filters
    const attendanceRecords = await Attendance.getAttendance(filters);    
    res.status(200).json(attendanceRecords);
  } catch (error) {
    console.error('Error in getAttendance:', error);
    res.status(500).json({ error: 'Failed to retrieve attendance records' });
  }
};

export const updateAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, date, notes, approved_by, conflict_version, is_deleted } = req.body;
    const authenticated_teacher_code = req.user.teacher_code;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;
    const local_updated_at = req.body.local_updated_at || new Date().toISOString();
    
    // Check if attendance record exists
    const existingAttendance = await Attendance.findById(id);
    if (!existingAttendance) {
      return res.status(404).json({ error: 'Attendance record not found' });
    }

    // Authorization: Only headteachers/admins can update attendance for any teacher.
    // Teachers can only update their own attendance records.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      if (existingAttendance.teacher_code !== authenticated_teacher_code || existingAttendance.school_id !== authenticated_school_id) {
        return res.status(403).json({ error: 'Unauthorized: You can only update your own attendance records within your school.' });
      }
    }

    // Authorization for approved_by: Only headteachers/admins can set or change approved_by.
    let final_approved_by = existingAttendance.approved_by;
    if (approved_by !== undefined) {
      if (authenticated_user_role === 'headteacher' || authenticated_user_role === 'admin') {
        final_approved_by = approved_by;
      } else {
        return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can approve attendance records.' });
      }
    }
    
    const updatedAttendance = await Attendance.update(id, { 
      status, 
      date, 
      notes, 
      teacher_code: authenticated_teacher_code, // Ensure teacher_code is from authenticated user
      local_updated_at, 
      approved_by: final_approved_by, 
      conflict_version: conflict_version || existingAttendance.conflict_version, 
      is_deleted: is_deleted || existingAttendance.is_deleted
    });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('attendance', updatedAttendance);
    }
    
    // Log the action
    await AuditLog.log({
      school_id: req.user.school_id,
      actor: req.user.id,
      action: 'UPDATE_ATTENDANCE',
      details: JSON.stringify({ 
        before: { status: existingAttendance.status, approved_by: existingAttendance.approved_by, conflict_version: existingAttendance.conflict_version, is_deleted: existingAttendance.is_deleted },
        after: { status, approved_by, conflict_version, is_deleted }
      })
    });
    
    res.status(200).json(updatedAttendance);
  } catch (error) {
    console.error('Error in updateAttendance:', error);
    res.status(500).json({ error: 'Failed to update attendance' });
  }
};

export const deleteAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const authenticated_user_role = req.user.role;
    const authenticated_school_id = req.user.school_id;
    
    // Check if attendance record exists
    const existingAttendance = await Attendance.findById(id);
    if (!existingAttendance) {
      return res.status(404).json({ error: 'Attendance record not found' });
    }

    // Authorization: Only headteachers or admins can delete attendance records.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can delete attendance records.' });
    }

    // Ensure the record belongs to the authenticated user's school
    if (existingAttendance.school_id !== authenticated_school_id) {
      return res.status(403).json({ error: 'Access denied. Cannot delete attendance record from another school.' });
    }
    
    await Attendance.delete(id);

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('attendance', { id, deleted: true });
    }
    
    // Log the action
    await AuditLog.log({
      school_id: req.user.school_id,
      actor: req.user.id,
      action: 'DELETE_ATTENDANCE',
      details: JSON.stringify({ student_code: existingAttendance.student_code, date: existingAttendance.date })
    });
    
    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteAttendance:', error);
    res.status(500).json({ error: 'Failed to delete attendance' });
  }
};
