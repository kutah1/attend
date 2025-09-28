
import Attendance from '../models/Attendance.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import AuditLog from '../models/AuditLog.js';
import UsageCounterService from '../services/usageCounterService.js';
import ConflictResolver from '../services/conflictResolver.js';

export const markAttendance = async (req, res) => {
  try {
    const { student_code, status, date, class_id } = req.body;
    const teacher_code = req.user.teacher_code; // Get from auth token
    const school_id = req.user.school_id;     // Get from auth token
    const local_updated_at = req.body.local_updated_at || new Date().toISOString();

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

    // Check if school has exceeded attendance records limit
    const hasExceededLimit = await UsageCounterService.hasExceededLimit(school_id, 'attendance_records_marked');
    if (hasExceededLimit) {
      return res.status(403).json({ 
        error: 'Monthly attendance records limit exceeded. Please upgrade your plan.' 
      });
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
        const teacher = await Teacher.findById(teacher_code); // teacher_code now comes from req.user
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
    
    // Mark attendance
    const attendanceResult = await Attendance.markAttendance({
      student_code,
      teacher_code,
      date,
      status,
      school_id: school_id || student.school_id,
      class_id: class_id || student.class_id,
      local_updated_at
    });
    
    // Check if there's a conflict
    if (attendanceResult.conflict) {
      return res.status(409).json({
        error: 'conflict',
        current: attendanceResult.current
      });
    }
    
    // Increment attendance records marked counter
    await UsageCounterService.incrementCounter(school_id, 'attendance_records_marked', 1);

    res.status(200).json(attendanceResult);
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
    const teacher = await Teacher.findById(teacher_code);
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
    
        // Validate each record and ensure student belongs to the school
        for (const record of records) {
          if (!record.student_code || !record.status) {
            return res.status(400).json({
              error: 'Each record must include student_code and status'
            });
          }
    
          if (!['present', 'absent', 'late', 'excused'].includes(record.status)) {
            return res.status(400).json({
              error: `Invalid status "${record.status}" for student ${record.student_code}`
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
        }    
    // Mark attendance for all students
    const results = [];
    const conflicts = [];
    
    for (const record of records) {
      const result = await Attendance.markAttendance({
        student_code: record.student_code,
        teacher_code,
        date,
        status: record.status,
        school_id,
        class_id,
        local_updated_at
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
          // Increment attendance records marked counter for successful records
          if (results.length > 0) {
            await UsageCounterService.incrementCounter(school_id, 'attendance_records_marked', results.length);
          }
          return res.status(409).json({
            error: 'conflict',
            success_count: results.length,
            conflicts
          });
        }
    
        // Increment attendance records marked counter for all successful records
        await UsageCounterService.incrementCounter(school_id, 'attendance_records_marked', results.length);
    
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
    const { status, date, notes } = req.body;
    const teacher_code = req.user.teacher_code;
    
    // Check if attendance record exists
    const existingAttendance = await Attendance.findById(id);
    if (!existingAttendance) {
      return res.status(404).json({ error: 'Attendance record not found' });
    }
    
    const updatedAttendance = await Attendance.update(id, { status, date, notes, teacher_code });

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
        before: { status: existingAttendance.status },
        after: { status }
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
    
    // Check if attendance record exists
    const existingAttendance = await Attendance.findById(id);
    if (!existingAttendance) {
      return res.status(404).json({ error: 'Attendance record not found' });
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
