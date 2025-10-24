import AttendanceQueue from '../models/AttendanceQueue.js';
import AuditLog from '../models/AuditLog.js';
import ConflictResolver from '../services/conflictResolver.js';

export const createAttendanceQueue = async (req, res) => {
  try {
    const { date, payload } = req.body;
    const school_id = req.user.school_id; // Get from auth token
    const teacher_code = req.user.teacher_code; // Get from auth token

    // Authorization: Only authenticated teachers can create queue records for their school.
    if (!req.user || req.user.role !== 'teacher' || !school_id || !teacher_code) {
      return res.status(403).json({ error: 'Unauthorized: Only authenticated teachers can create attendance queue records.' });
    }

    if (!date || !payload) {
      return res.status(400).json({ error: 'Date and payload are required' });
    }

    if (!Array.isArray(payload) || payload.length === 0) {
      return res.status(400).json({ error: 'Payload must be a non-empty array of attendance records.' });
    }

    // Basic validation for each record in the payload
    for (const record of payload) {
      if (!record.student_code || !record.status) {
        return res.status(400).json({ error: 'Each record in payload must include student_code and status.' });
      }
      if (!['present', 'absent', 'late', 'excused'].includes(record.status)) {
        return res.status(400).json({ error: `Invalid status "${record.status}" for student ${record.student_code} in payload.` });
      }
    }

    const queueRecord = await AttendanceQueue.create({
      school_id,
      teacher_code,
      date,
      payload,
      is_synced: 0, // New records are unsynced by default
      sync_attempt_count: 0
    });

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('attendance_queue', queueRecord);
    }

    await AuditLog.log({
      school_id,
      actor: req.user.id,
      action: 'CREATE_ATTENDANCE_QUEUE',
      details: JSON.stringify({ queue_id: queueRecord.id, date, teacher_code })
    });

    res.status(201).json(queueRecord);
  } catch (error) {
    console.error('Error in createAttendanceQueue:', error);
    res.status(500).json({ error: 'Failed to create attendance queue record' });
  }
};

export const getAttendanceQueues = async (req, res) => {
  try {
    const { is_synced } = req.query;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    // Authorization: Teachers can only see records for their school. Headteachers/Admins can see all.
    let school_id_filter = authenticated_school_id;
    if (authenticated_user_role === 'headteacher' || authenticated_user_role === 'admin') {
      // Headteachers/Admins can optionally filter by school_id from query, otherwise see all
      school_id_filter = req.query.school_id || undefined;
    }

    const filters = {};
    if (school_id_filter) filters.school_id = school_id_filter;
    if (is_synced !== undefined) filters.is_synced = is_synced;

    const queueRecords = await AttendanceQueue.findAll(filters);
    res.status(200).json(queueRecords);
  } catch (error) {
    console.error('Error in getAttendanceQueues:', error);
    res.status(500).json({ error: 'Failed to retrieve attendance queue records' });
  }
};

export const getAttendanceQueueById = async (req, res) => {
  try {
    const { id } = req.params;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    const queueRecord = await AttendanceQueue.findById(id);

    if (!queueRecord) {
      return res.status(404).json({ error: 'Attendance queue record not found' });
    }

    // Authorization: Teachers can only see records for their school. Headteachers/Admins can see all.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      if (queueRecord.school_id !== authenticated_school_id) {
        return res.status(403).json({ error: 'Access denied. You do not have permission to view this record.' });
      }
    }

    res.status(200).json(queueRecord);
  } catch (error) {
    console.error('Error in getAttendanceQueueById:', error);
    res.status(500).json({ error: 'Failed to retrieve attendance queue record' });
  }
};

export const updateAttendanceQueue = async (req, res) => {
  try {
    const { id } = req.params;
    const { payload, is_synced, sync_attempt_count } = req.body;
    const authenticated_school_id = req.user.school_id;
    const authenticated_teacher_code = req.user.teacher_code;
    const authenticated_user_role = req.user.role;

    const existingQueueRecord = await AttendanceQueue.findById(id);
    if (!existingQueueRecord) {
      return res.status(404).json({ error: 'Attendance queue record not found' });
    }

    // Authorization: Only headteachers/admins can update any record.
    // Teachers can only update their own records within their school.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      if (existingQueueRecord.school_id !== authenticated_school_id || existingQueueRecord.teacher_code !== authenticated_teacher_code) {
        return res.status(403).json({ error: 'Unauthorized: You can only update your own attendance queue records within your school.' });
      }
    }

    if (payload) {
      if (!Array.isArray(payload) || payload.length === 0) {
        return res.status(400).json({ error: 'Payload must be a non-empty array of attendance records.' });
      }
      for (const record of payload) {
        if (!record.student_code || !record.status) {
          return res.status(400).json({ error: 'Each record in payload must include student_code and status.' });
        }
        if (!['present', 'absent', 'late', 'excused'].includes(record.status)) {
          return res.status(400).json({ error: `Invalid status "${record.status}" for student ${record.student_code} in payload.` });
        }
      }
    }

    const updatedQueueRecord = await AttendanceQueue.update(id, {
      school_id: existingQueueRecord.school_id, // school_id cannot be changed via update
      teacher_code: existingQueueRecord.teacher_code, // teacher_code cannot be changed via update
      date: existingQueueRecord.date, // date cannot be changed via update
      payload,
      is_synced,
      sync_attempt_count
    });

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('attendance_queue', updatedQueueRecord);
    }

    await AuditLog.log({
      school_id: existingQueueRecord.school_id,
      actor: req.user.id,
      action: 'UPDATE_ATTENDANCE_QUEUE',
      details: JSON.stringify({ queue_id: id, date: updatedQueueRecord.date, teacher_code: updatedQueueRecord.teacher_code })
    });

    res.status(200).json(updatedQueueRecord);
  } catch (error) {
    console.error('Error in updateAttendanceQueue:', error);
    res.status(500).json({ error: 'Failed to update attendance queue record' });
  }
};

export const deleteAttendanceQueue = async (req, res) => {
  try {
    const { id } = req.params;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    const existingQueueRecord = await AttendanceQueue.findById(id);
    if (!existingQueueRecord) {
      return res.status(404).json({ error: 'Attendance queue record not found' });
    }

    // Authorization: Only headteachers/admins can delete any record.
    // Teachers can only delete their own records within their school.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      if (existingQueueRecord.school_id !== authenticated_school_id || existingQueueRecord.teacher_code !== req.user.teacher_code) {
        return res.status(403).json({ error: 'Unauthorized: You can only delete your own attendance queue records within your school.' });
      }
    }

    await AttendanceQueue.delete(id);

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('attendance_queue', { id, deleted: true });
    }

    await AuditLog.log({
      school_id: existingQueueRecord.school_id,
      actor: req.user.id,
      action: 'DELETE_ATTENDANCE_QUEUE',
      details: JSON.stringify({ queue_id: id, date: existingQueueRecord.date, teacher_code: existingQueueRecord.teacher_code })
    });

    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteAttendanceQueue:', error);
    res.status(500).json({ error: 'Failed to delete attendance queue record' });
  }
};