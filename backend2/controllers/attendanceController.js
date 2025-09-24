import Attendance from '../models/Attendance.js';
import Student from '../models/Student.js';
import Teacher from '../models/Teacher.js';
import AuditLog from '../models/AuditLog.js';

export const markAttendance = async (req, res) => {
  try {
    const { student_code, status, date, school_id, class_id } = req.body;
    const teacher_code = req.body.teacher_code; // In a real app, this would come from auth token
    const local_updated_at = req.body.local_updated_at || new Date().toISOString();
    
    // Validate input
    if (!student_code || !status || !date || !teacher_code) {
      return res.status(400).json({ 
        error: 'Student code, status, date, and teacher code are required' 
      });
    }
    
    if (!['present', 'absent', 'late'].includes(status)) {
      return res.status(400).json({ 
        error: 'Status must be one of: present, absent, late' 
      });
    }
    
    // Verify student exists
    const student = await Student.findByCode(student_code);
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    // Verify teacher exists and is approved
    const teacher = await Teacher.findById(teacher_code);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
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
    
    res.status(200).json(attendanceResult);
  } catch (error) {
    console.error('Error in markAttendance:', error);
    res.status(500).json({ error: 'Failed to mark attendance' });
  }
};

export const markBulkAttendance = async (req, res) => {
  try {
    const records = req.body;
    const teacher_code = req.query.teacher_code; // In a real app, this would come from auth token
    const date = req.query.date || new Date().toISOString().split('T')[0]; // Default to today
    const school_id = req.query.school_id; // In a real app, this would come from auth token
    const class_id = req.query.class_id;
    const local_updated_at = req.query.local_updated_at || new Date().toISOString();
    
    // Validate input
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: 'Records must be a non-empty array' });
    }
    
    if (!teacher_code) {
      return res.status(400).json({ error: 'Teacher code is required' });
    }
    
    if (!school_id) {
      return res.status(400).json({ error: 'School ID is required' });
    }
    
    // Verify teacher exists and is approved
    const teacher = await Teacher.findById(teacher_code);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }
    
    if (!teacher.approved) {
      return res.status(403).json({ error: 'Teacher is not approved' });
    }
    
    // Validate each record
    for (const record of records) {
      if (!record.student_code || !record.status) {
        return res.status(400).json({ 
          error: 'Each record must include student_code and status' 
        });
      }
      
      if (!['present', 'absent', 'late'].includes(record.status)) {
        return res.status(400).json({ 
          error: `Invalid status "${record.status}" for student ${record.student_code}` 
        });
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
      actor: teacher_code,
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
    
    res.status(200).json(results);
  } catch (error) {
    console.error('Error in markBulkAttendance:', error);
    res.status(500).json({ error: 'Failed to mark bulk attendance' });
  }
};

export const getAttendance = async (req, res) => {
  try {
    const { class_id, date, student_code } = req.query;
    
    // At least one filter is required
    if (!class_id && !date && !student_code) {
      return res.status(400).json({ 
        error: 'At least one filter (class_id, date, or student_code) is required' 
      });
    }
    
    const filters = { class_id, date, student_code };
    const attendanceRecords = await Attendance.getAttendance(filters);
    
    res.status(200).json(attendanceRecords);
  } catch (error) {
    console.error('Error in getAttendance:', error);
    res.status(500).json({ error: 'Failed to retrieve attendance records' });
  }
};