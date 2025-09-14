const express = require('express');
const { body, validationResult, param, query } = require('express-validator');
const { In } = require('typeorm');
const { authenticate, authorize } = require('../middleware/auth');
const databaseConfig = require('../config/database');
const Attendance = require('../entities/Attendance');
const Student = require('../entities/Student');
const logger = require('../utils/logger');

const router = express.Router();

// All attendance routes require authentication
router.use(authenticate);

/**
 * Get all attendance records with optional filters
 * GET /api/attendance
 * Query params: date, studentId, className, status, period
 */
router.get('/', [
  query('date').optional().isDate().withMessage('Date must be in YYYY-MM-DD format'),
  query('studentId').optional().isInt({ min: 1 }).withMessage('Student ID must be a positive integer'),
  query('className').optional().notEmpty().withMessage('Class name cannot be empty'),
  query('status').optional().isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid status'),
  query('period').optional().notEmpty().withMessage('Period cannot be empty'),
  query('limit').optional().isInt({ min: 1, max: 1000 }).withMessage('Limit must be between 1 and 1000'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { date, studentId, className, status, period, limit = 100, offset = 0 } = req.query;
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    // Build query conditions
    let queryBuilder = attendanceRepository
      .createQueryBuilder('attendance')
      .where('attendance.school_id = :schoolId', { schoolId: req.user.school_id });

    // Apply filters
    if (date) {
      queryBuilder.andWhere('attendance.att_date = :date', { date });
    }

    if (studentId) {
      const student = await studentRepository.findOne({
        where: { id: parseInt(studentId), school_id: req.user.school_id }
      });
      if (student) {
        queryBuilder.andWhere('attendance.student_token = :studentToken', { 
          studentToken: student.student_token 
        });
      } else {
        return res.status(404).json({
          error: 'Student not found',
          code: 'STUDENT_NOT_FOUND',
          timestamp: new Date().toISOString()
        });
      }
    }

    if (className) {
      // Get students from the specified class
      const classStudents = await studentRepository.find({
        where: { class_name: className, school_id: req.user.school_id }
      });
      const studentTokens = classStudents.map(s => s.student_token);
      
      if (studentTokens.length > 0) {
        queryBuilder.andWhere('attendance.student_token IN (:...studentTokens)', { studentTokens });
      } else {
        return res.json({
          attendance: [],
          total: 0,
          filters: { date, studentId, className, status, period },
          timestamp: new Date().toISOString()
        });
      }
    }

    if (status) {
      queryBuilder.andWhere('attendance.status = :status', { status });
    }

    if (period) {
      queryBuilder.andWhere('attendance.period = :period', { period });
    }

    // Get total count
    const totalCount = await queryBuilder.getCount();

    // Apply pagination and ordering
    const attendanceRecords = await queryBuilder
      .orderBy('attendance.att_date', 'DESC')
      .addOrderBy('attendance.created_at', 'DESC')
      .limit(parseInt(limit))
      .offset(parseInt(offset))
      .getMany();

    // Get student details for each attendance record
    const enrichedRecords = await Promise.all(
      attendanceRecords.map(async (record) => {
        const student = await studentRepository.findOne({
          where: { student_token: record.student_token, school_id: req.user.school_id }
        });

        return {
          id: record.id,
          student: student ? {
            id: student.id,
            local_id: student.local_id,
            full_name: student.full_name,
            class_name: student.class_name
          } : null,
          att_date: record.att_date,
          period: record.period,
          status: record.status,
          reason_code: record.reason_code,
          notes: record.notes,
          marked_by: record.marked_by,
          marked_at: record.marked_at,
          created_at: record.created_at
        };
      })
    );

    logger.info('Attendance records retrieved', {
      count: enrichedRecords.length,
      total: totalCount,
      filters: { date, studentId, className, status, period },
      userId: req.user.id,
      requestId: req.requestId
    });

    res.json({
      attendance: enrichedRecords,
      total: totalCount,
      limit: parseInt(limit),
      offset: parseInt(offset),
      filters: { date, studentId, className, status, period },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving attendance records', {
      error: error.message,
      stack: error.stack,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve attendance records',
      code: 'ATTENDANCE_FETCH_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get attendance statistics
 * GET /api/attendance/stats
 */
router.get('/stats', [
  query('date').optional().isDate().withMessage('Date must be in YYYY-MM-DD format'),
  query('className').optional().notEmpty().withMessage('Class name cannot be empty')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { date, className } = req.query;
    const today = date || new Date().toISOString().split('T')[0];
    
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    // Build base query
    let baseQuery = attendanceRepository
      .createQueryBuilder('attendance')
      .where('attendance.school_id = :schoolId', { schoolId: req.user.school_id })
      .andWhere('attendance.att_date = :date', { date: today });

    // Filter by class if specified
    if (className) {
      const classStudents = await studentRepository.find({
        where: { class_name: className, school_id: req.user.school_id }
      });
      const studentTokens = classStudents.map(s => s.student_token);
      
      if (studentTokens.length > 0) {
        baseQuery.andWhere('attendance.student_token IN (:...studentTokens)', { studentTokens });
      }
    }

    // Get status counts
    const [
      totalRecords,
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      totalStudents
    ] = await Promise.all([
      baseQuery.getCount(),
      baseQuery.clone().andWhere('attendance.status = :status', { status: 'present' }).getCount(),
      baseQuery.clone().andWhere('attendance.status = :status', { status: 'absent' }).getCount(),
      baseQuery.clone().andWhere('attendance.status = :status', { status: 'late' }).getCount(),
      baseQuery.clone().andWhere('attendance.status = :status', { status: 'excused' }).getCount(),
      className 
        ? studentRepository.count({ where: { class_name: className, school_id: req.user.school_id, status: 'active' } })
        : studentRepository.count({ where: { school_id: req.user.school_id, status: 'active' } })
    ]);

    // Calculate percentages
    const attendanceRate = totalRecords > 0 ? ((presentCount + lateCount) / totalRecords * 100).toFixed(2) : '0.00';
    const absenteeRate = totalRecords > 0 ? (absentCount / totalRecords * 100).toFixed(2) : '0.00';

    res.json({
      date: today,
      className: className || 'All Classes',
      overview: {
        total_students: totalStudents,
        total_recorded: totalRecords,
        not_recorded: Math.max(0, totalStudents - totalRecords)
      },
      by_status: {
        present: presentCount,
        absent: absentCount,
        late: lateCount,
        excused: excusedCount
      },
      rates: {
        attendance_rate: `${attendanceRate}%`,
        absentee_rate: `${absenteeRate}%`
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving attendance statistics', {
      error: error.message,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve attendance statistics',
      code: 'ATTENDANCE_STATS_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get attendance record by ID
 * GET /api/attendance/:id
 */
router.get('/:id', [
  param('id').isInt({ min: 1 }).withMessage('Attendance ID must be a positive integer')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { id } = req.params;
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    const attendance = await attendanceRepository.findOne({
      where: { 
        id: parseInt(id),
        school_id: req.user.school_id 
      }
    });

    if (!attendance) {
      return res.status(404).json({
        error: 'Attendance record not found',
        code: 'ATTENDANCE_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    // Get student details
    const student = await studentRepository.findOne({
      where: { 
        student_token: attendance.student_token,
        school_id: req.user.school_id 
      }
    });

    logger.info('Attendance record retrieved by ID', {
      attendanceId: attendance.id,
      studentId: student?.id,
      date: attendance.att_date,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.json({
      attendance: {
        id: attendance.id,
        student: student ? {
          id: student.id,
          local_id: student.local_id,
          full_name: student.full_name,
          class_name: student.class_name
        } : null,
        att_date: attendance.att_date,
        period: attendance.period,
        status: attendance.status,
        reason_code: attendance.reason_code,
        notes: attendance.notes,
        marked_by: attendance.marked_by,
        marked_at: attendance.marked_at,
        created_at: attendance.created_at,
        synced_at: attendance.synced_at
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving attendance record by ID', {
      error: error.message,
      attendanceId: req.params.id,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve attendance record',
      code: 'ATTENDANCE_FETCH_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get attendance records for a specific student
 * GET /api/attendance/student/:studentId
 */
router.get('/student/:studentId', [
  param('studentId').isInt({ min: 1 }).withMessage('Student ID must be a positive integer'),
  query('startDate').optional().isDate().withMessage('Start date must be in YYYY-MM-DD format'),
  query('endDate').optional().isDate().withMessage('End date must be in YYYY-MM-DD format'),
  query('status').optional().isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid status'),
  query('limit').optional().isInt({ min: 1, max: 500 }).withMessage('Limit must be between 1 and 500')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { studentId } = req.params;
    const { startDate, endDate, status, limit = 100 } = req.query;
    
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    // Verify student exists
    const student = await studentRepository.findOne({
      where: { id: parseInt(studentId), school_id: req.user.school_id }
    });

    if (!student) {
      return res.status(404).json({
        error: 'Student not found',
        code: 'STUDENT_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    // Build query
    let queryBuilder = attendanceRepository
      .createQueryBuilder('attendance')
      .where('attendance.student_token = :studentToken', { studentToken: student.student_token })
      .andWhere('attendance.school_id = :schoolId', { schoolId: req.user.school_id });

    if (startDate) {
      queryBuilder.andWhere('attendance.att_date >= :startDate', { startDate });
    }

    if (endDate) {
      queryBuilder.andWhere('attendance.att_date <= :endDate', { endDate });
    }

    if (status) {
      queryBuilder.andWhere('attendance.status = :status', { status });
    }

    const [attendanceRecords, totalCount] = await Promise.all([
      queryBuilder
        .orderBy('attendance.att_date', 'DESC')
        .addOrderBy('attendance.period', 'ASC')
        .limit(parseInt(limit))
        .getMany(),
      queryBuilder.getCount()
    ]);

    // Calculate statistics
    const stats = {
      total_records: totalCount,
      present: attendanceRecords.filter(a => a.status === 'present').length,
      absent: attendanceRecords.filter(a => a.status === 'absent').length,
      late: attendanceRecords.filter(a => a.status === 'late').length,
      excused: attendanceRecords.filter(a => a.status === 'excused').length
    };

    res.json({
      student: {
        id: student.id,
        local_id: student.local_id,
        full_name: student.full_name,
        class_name: student.class_name
      },
      attendance: attendanceRecords.map(record => ({
        id: record.id,
        att_date: record.att_date,
        period: record.period,
        status: record.status,
        reason_code: record.reason_code,
        notes: record.notes,
        marked_by: record.marked_by,
        marked_at: record.marked_at
      })),
      statistics: stats,
      filters: { startDate, endDate, status },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving student attendance', {
      error: error.message,
      studentId: req.params.studentId,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve student attendance',
      code: 'STUDENT_ATTENDANCE_FETCH_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get attendance records for a specific class
 * GET /api/attendance/class/:className
 */
router.get('/class/:className', [
  param('className').notEmpty().withMessage('Class name is required'),
  query('date').optional().isDate().withMessage('Date must be in YYYY-MM-DD format'),
  query('status').optional().isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid status'),
  query('period').optional().notEmpty().withMessage('Period cannot be empty')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { className } = req.params;
    const { date, status, period } = req.query;
    const today = date || new Date().toISOString().split('T')[0];
    
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    // Get all students in the class
    const classStudents = await studentRepository.find({
      where: { 
        class_name: className,
        school_id: req.user.school_id,
        status: 'active'
      },
      order: { full_name: 'ASC' }
    });

    if (classStudents.length === 0) {
      return res.status(404).json({
        error: 'No active students found in this class',
        code: 'CLASS_EMPTY',
        timestamp: new Date().toISOString()
      });
    }

    const studentTokens = classStudents.map(s => s.student_token);

    // Build attendance query
    let queryBuilder = attendanceRepository
      .createQueryBuilder('attendance')
      .where('attendance.student_token IN (:...studentTokens)', { studentTokens })
      .andWhere('attendance.school_id = :schoolId', { schoolId: req.user.school_id })
      .andWhere('attendance.att_date = :date', { date: today });

    if (status) {
      queryBuilder.andWhere('attendance.status = :status', { status });
    }

    if (period) {
      queryBuilder.andWhere('attendance.period = :period', { period });
    }

    const attendanceRecords = await queryBuilder
      .orderBy('attendance.created_at', 'ASC')
      .getMany();

    // Create a map of attendance by student token
    const attendanceMap = new Map();
    attendanceRecords.forEach(record => {
      attendanceMap.set(record.student_token, record);
    });

    // Combine student data with attendance data
    const classAttendance = classStudents.map(student => {
      const attendance = attendanceMap.get(student.student_token);
      
      return {
        student: {
          id: student.id,
          local_id: student.local_id,
          full_name: student.full_name,
          class_name: student.class_name
        },
        attendance: attendance ? {
          id: attendance.id,
          att_date: attendance.att_date,
          period: attendance.period,
          status: attendance.status,
          reason_code: attendance.reason_code,
          notes: attendance.notes,
          marked_by: attendance.marked_by,
          marked_at: attendance.marked_at
        } : null
      };
    });

    // Calculate class statistics
    const recordedCount = attendanceRecords.length;
    const presentCount = attendanceRecords.filter(a => a.status === 'present').length;
    const absentCount = attendanceRecords.filter(a => a.status === 'absent').length;
    const lateCount = attendanceRecords.filter(a => a.status === 'late').length;
    const excusedCount = attendanceRecords.filter(a => a.status === 'excused').length;

    res.json({
      class_name: className,
      date: today,
      summary: {
        total_students: classStudents.length,
        recorded: recordedCount,
        not_recorded: classStudents.length - recordedCount,
        present: presentCount,
        absent: absentCount,
        late: lateCount,
        excused: excusedCount,
        attendance_rate: recordedCount > 0 ? `${((presentCount + lateCount) / recordedCount * 100).toFixed(2)}%` : '0.00%'
      },
      attendance: classAttendance,
      filters: { date: today, status, period },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving class attendance', {
      error: error.message,
      className: req.params.className,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve class attendance',
      code: 'CLASS_ATTENDANCE_FETCH_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get attendance records for a specific date
 * GET /api/attendance/date/:date
 */
router.get('/date/:date', [
  param('date').isDate().withMessage('Date must be in YYYY-MM-DD format'),
  query('className').optional().notEmpty().withMessage('Class name cannot be empty'),
  query('status').optional().isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid status'),
  query('period').optional().notEmpty().withMessage('Period cannot be empty')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { date } = req.params;
    const { className, status, period } = req.query;
    
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    // Build query
    let queryBuilder = attendanceRepository
      .createQueryBuilder('attendance')
      .where('attendance.school_id = :schoolId', { schoolId: req.user.school_id })
      .andWhere('attendance.att_date = :date', { date });

    // Filter by class if specified
    if (className) {
      const classStudents = await studentRepository.find({
        where: { class_name: className, school_id: req.user.school_id }
      });
      const studentTokens = classStudents.map(s => s.student_token);
      
      if (studentTokens.length > 0) {
        queryBuilder.andWhere('attendance.student_token IN (:...studentTokens)', { studentTokens });
      } else {
        return res.json({
          date: date,
          className: className,
          attendance: [],
          summary: { total_records: 0, present: 0, absent: 0, late: 0, excused: 0 },
          timestamp: new Date().toISOString()
        });
      }
    }

    if (status) {
      queryBuilder.andWhere('attendance.status = :status', { status });
    }

    if (period) {
      queryBuilder.andWhere('attendance.period = :period', { period });
    }

    const attendanceRecords = await queryBuilder
      .orderBy('attendance.created_at', 'ASC')
      .getMany();

    // Get student details for each record
    const enrichedRecords = await Promise.all(
      attendanceRecords.map(async (record) => {
        const student = await studentRepository.findOne({
          where: { student_token: record.student_token, school_id: req.user.school_id }
        });

        return {
          id: record.id,
          student: student ? {
            id: student.id,
            local_id: student.local_id,
            full_name: student.full_name,
            class_name: student.class_name
          } : null,
          att_date: record.att_date,
          period: record.period,
          status: record.status,
          reason_code: record.reason_code,
          notes: record.notes,
          marked_by: record.marked_by,
          marked_at: record.marked_at
        };
      })
    );

    // Calculate summary statistics
    const summary = {
      total_records: attendanceRecords.length,
      present: attendanceRecords.filter(a => a.status === 'present').length,
      absent: attendanceRecords.filter(a => a.status === 'absent').length,
      late: attendanceRecords.filter(a => a.status === 'late').length,
      excused: attendanceRecords.filter(a => a.status === 'excused').length
    };

    res.json({
      date: date,
      className: className || 'All Classes',
      attendance: enrichedRecords,
      summary: summary,
      filters: { className, status, period },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving attendance by date', {
      error: error.message,
      date: req.params.date,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve attendance by date',
      code: 'DATE_ATTENDANCE_FETCH_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Record individual attendance
 * POST /api/attendance
 */
router.post('/', [
  body('student_id').isInt({ min: 1 }).withMessage('Student ID is required and must be a positive integer'),
  body('att_date').isDate().withMessage('Attendance date is required in YYYY-MM-DD format'),
  body('status').isIn(['present', 'absent', 'late', 'excused']).withMessage('Status must be present, absent, late, or excused'),
  body('period').optional().isLength({ min: 1, max: 20 }).withMessage('Period must be 1-20 characters'),
  body('reason_code').optional().isLength({ min: 1, max: 50 }).withMessage('Reason code must be 1-50 characters'),
  body('notes').optional().isLength({ max: 500 }).withMessage('Notes must be 500 characters or less')
], authorize(['headteacher', 'teacher']), async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { student_id, att_date, status, period, reason_code, notes } = req.body;
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    // Verify student exists and belongs to school
    const student = await studentRepository.findOne({
      where: { id: parseInt(student_id), school_id: req.user.school_id }
    });

    if (!student) {
      return res.status(404).json({
        error: 'Student not found',
        code: 'STUDENT_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    // Check if attendance already exists for this student and date
    const existingAttendance = await attendanceRepository.findOne({
      where: {
        student_token: student.student_token,
        school_id: req.user.school_id,
        att_date: att_date,
        period: period || null
      }
    });

    if (existingAttendance) {
      return res.status(409).json({
        error: 'Attendance already recorded for this student, date, and period',
        code: 'ATTENDANCE_EXISTS',
        existing: {
          id: existingAttendance.id,
          status: existingAttendance.status,
          marked_at: existingAttendance.marked_at
        },
        timestamp: new Date().toISOString()
      });
    }

    // Create attendance record
    const attendanceData = {
      student_token: student.student_token,
      school_id: req.user.school_id,
      att_date: att_date,
      period: period || null,
      status: status,
      reason_code: reason_code || null,
      notes: notes || null,
      marked_by: req.user.email,
      marked_at: new Date(),
      sync_attempts: 0,
      metadata: {
        marked_by_role: req.user.role,
        marked_by_id: req.user.id
      }
    };

    const savedAttendance = await attendanceRepository.save(attendanceData);

    logger.info('Attendance recorded successfully', {
      attendanceId: savedAttendance.id,
      studentId: student.id,
      studentLocalId: student.local_id,
      date: att_date,
      status: status,
      period: period,
      markedBy: req.user.email,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(201).json({
      message: 'Attendance recorded successfully',
      attendance: {
        id: savedAttendance.id,
        student: {
          id: student.id,
          local_id: student.local_id,
          full_name: student.full_name,
          class_name: student.class_name
        },
        att_date: savedAttendance.att_date,
        period: savedAttendance.period,
        status: savedAttendance.status,
        reason_code: savedAttendance.reason_code,
        notes: savedAttendance.notes,
        marked_by: savedAttendance.marked_by,
        marked_at: savedAttendance.marked_at,
        created_at: savedAttendance.created_at
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error recording attendance', {
      error: error.message,
      stack: error.stack,
      studentId: req.body.student_id,
      date: req.body.att_date,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to record attendance',
      code: 'ATTENDANCE_CREATE_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Record bulk attendance for multiple students
 * POST /api/attendance/bulk
 */
router.post('/bulk', [
  body('att_date').isDate().withMessage('Attendance date is required in YYYY-MM-DD format'),
  body('period').optional().isLength({ min: 1, max: 20 }).withMessage('Period must be 1-20 characters'),
  body('class_name').optional().notEmpty().withMessage('Class name cannot be empty'),
  body('records').isArray({ min: 1 }).withMessage('Records array is required with at least one record'),
  body('records.*.student_id').isInt({ min: 1 }).withMessage('Each record must have a valid student ID'),
  body('records.*.status').isIn(['present', 'absent', 'late', 'excused']).withMessage('Each record must have a valid status'),
  body('records.*.reason_code').optional().isLength({ min: 1, max: 50 }).withMessage('Reason code must be 1-50 characters'),
  body('records.*.notes').optional().isLength({ max: 500 }).withMessage('Notes must be 500 characters or less')
], authorize(['headteacher', 'teacher']), async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { att_date, period, class_name, records } = req.body;
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    // Validate all students exist and belong to the school (and class if specified)
    const studentIds = records.map(r => r.student_id);
    let studentQuery = {
      id: In(studentIds),
      school_id: req.user.school_id
    };

    if (class_name) {
      studentQuery.class_name = class_name;
    }

    const students = await studentRepository.find({
      where: studentQuery
    });

    if (students.length !== studentIds.length) {
      const foundIds = students.map(s => s.id);
      const missingIds = studentIds.filter(id => !foundIds.includes(parseInt(id)));
      
      return res.status(404).json({
        error: 'Some students not found',
        code: 'STUDENTS_NOT_FOUND',
        missing_student_ids: missingIds,
        timestamp: new Date().toISOString()
      });
    }

    // Check for existing attendance records (unique constraint: school_id, student_token, att_date)
    const studentTokens = students.map(s => s.student_token);
    const existingAttendance = await attendanceRepository.find({
      where: {
        student_token: In(studentTokens),
        school_id: req.user.school_id,
        att_date: att_date
      }
    });

    if (existingAttendance.length > 0) {
      const existingStudentTokens = existingAttendance.map(a => a.student_token);
      const existingStudents = students.filter(s => existingStudentTokens.includes(s.student_token));
      
      return res.status(409).json({
        error: 'Attendance already recorded for some students',
        code: 'BULK_ATTENDANCE_EXISTS',
        existing_students: existingStudents.map(s => ({
          id: s.id,
          local_id: s.local_id,
          full_name: s.full_name
        })),
        timestamp: new Date().toISOString()
      });
    }

    // Create attendance records
    const attendanceRecords = records.map(record => {
      const student = students.find(s => s.id === parseInt(record.student_id));
      
      return {
        student_token: student.student_token,
        school_id: req.user.school_id,
        att_date: att_date,
        period: period || null,
        status: record.status,
        reason_code: record.reason_code || null,
        notes: record.notes || null,
        marked_by: req.user.email,
        marked_at: new Date(),
        sync_attempts: 0,
        metadata: {
          marked_by_role: req.user.role,
          marked_by_id: req.user.id,
          bulk_operation: true,
          class_name: class_name || 'mixed'
        }
      };
    });

    const savedAttendance = await attendanceRepository.save(attendanceRecords);

    logger.info('Bulk attendance recorded successfully', {
      recordCount: savedAttendance.length,
      date: att_date,
      period: period,
      className: class_name,
      markedBy: req.user.email,
      userId: req.user.id,
      requestId: req.requestId
    });

    // Prepare response with student details
    const responseRecords = savedAttendance.map(attendance => {
      const student = students.find(s => s.student_token === attendance.student_token);
      
      return {
        id: attendance.id,
        student: {
          id: student.id,
          local_id: student.local_id,
          full_name: student.full_name,
          class_name: student.class_name
        },
        att_date: attendance.att_date,
        period: attendance.period,
        status: attendance.status,
        reason_code: attendance.reason_code,
        notes: attendance.notes,
        marked_by: attendance.marked_by,
        marked_at: attendance.marked_at
      };
    });

    res.status(201).json({
      message: 'Bulk attendance recorded successfully',
      summary: {
        total_records: savedAttendance.length,
        date: att_date,
        period: period,
        class_name: class_name || 'mixed',
        status_counts: {
          present: responseRecords.filter(r => r.status === 'present').length,
          absent: responseRecords.filter(r => r.status === 'absent').length,
          late: responseRecords.filter(r => r.status === 'late').length,
          excused: responseRecords.filter(r => r.status === 'excused').length
        }
      },
      attendance: responseRecords,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error recording bulk attendance', {
      error: error.message,
      stack: error.stack,
      recordCount: req.body.records?.length,
      date: req.body.att_date,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to record bulk attendance',
      code: 'BULK_ATTENDANCE_CREATE_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get daily attendance report
 * GET /api/attendance/reports/daily
 */
router.get('/reports/daily', [
  query('date').optional().isDate().withMessage('Date must be in YYYY-MM-DD format'),
  query('className').optional().notEmpty().withMessage('Class name cannot be empty')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { date, className } = req.query;
    const reportDate = date || new Date().toISOString().split('T')[0];
    
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    // Get all students (optionally filtered by class)
    let studentQuery = { school_id: req.user.school_id, status: 'active' };
    if (className) {
      studentQuery.class_name = className;
    }

    const allStudents = await studentRepository.find({
      where: studentQuery,
      order: { class_name: 'ASC', full_name: 'ASC' }
    });

    if (allStudents.length === 0) {
      return res.json({
        date: reportDate,
        className: className || 'All Classes',
        summary: { total_students: 0, attendance_recorded: 0, attendance_rate: '0.00%' },
        by_class: [],
        timestamp: new Date().toISOString()
      });
    }

    const studentTokens = allStudents.map(s => s.student_token);

    // Get attendance records for the date
    let attendanceQuery = attendanceRepository
      .createQueryBuilder('attendance')
      .where('attendance.school_id = :schoolId', { schoolId: req.user.school_id })
      .andWhere('attendance.att_date = :date', { date: reportDate })
      .andWhere('attendance.student_token IN (:...studentTokens)', { studentTokens });

    const attendanceRecords = await attendanceQuery.getMany();

    // Group students by class
    const classSummary = {};
    allStudents.forEach(student => {
      if (!classSummary[student.class_name]) {
        classSummary[student.class_name] = {
          class_name: student.class_name,
          total_students: 0,
          attendance_recorded: 0,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          not_recorded: 0
        };
      }
      classSummary[student.class_name].total_students++;
    });

    // Process attendance records
    attendanceRecords.forEach(record => {
      const student = allStudents.find(s => s.student_token === record.student_token);
      if (student && classSummary[student.class_name]) {
        classSummary[student.class_name].attendance_recorded++;
        classSummary[student.class_name][record.status]++;
      }
    });

    // Calculate not recorded and attendance rates
    Object.values(classSummary).forEach(classData => {
      classData.not_recorded = classData.total_students - classData.attendance_recorded;
      classData.attendance_rate = classData.attendance_recorded > 0 
        ? `${((classData.present + classData.late) / classData.attendance_recorded * 100).toFixed(2)}%`
        : '0.00%';
    });

    // Overall summary
    const totalStudents = allStudents.length;
    const totalRecorded = attendanceRecords.length;
    const totalPresent = attendanceRecords.filter(r => r.status === 'present').length;
    const totalLate = attendanceRecords.filter(r => r.status === 'late').length;
    const overallAttendanceRate = totalRecorded > 0 
      ? `${((totalPresent + totalLate) / totalRecorded * 100).toFixed(2)}%`
      : '0.00%';

    res.json({
      date: reportDate,
      className: className || 'All Classes',
      summary: {
        total_students: totalStudents,
        attendance_recorded: totalRecorded,
        not_recorded: totalStudents - totalRecorded,
        present: totalPresent,
        absent: attendanceRecords.filter(r => r.status === 'absent').length,
        late: totalLate,
        excused: attendanceRecords.filter(r => r.status === 'excused').length,
        attendance_rate: overallAttendanceRate
      },
      by_class: Object.values(classSummary).sort((a, b) => a.class_name.localeCompare(b.class_name)),
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error generating daily attendance report', {
      error: error.message,
      date: req.query.date,
      className: req.query.className,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to generate daily attendance report',
      code: 'DAILY_REPORT_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get weekly attendance summary
 * GET /api/attendance/reports/weekly
 */
router.get('/reports/weekly', [
  query('startDate').optional().isDate().withMessage('Start date must be in YYYY-MM-DD format'),
  query('className').optional().notEmpty().withMessage('Class name cannot be empty')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { startDate, className } = req.query;
    
    // Calculate date range (default to current week)
    const start = startDate ? new Date(startDate) : new Date();
    if (!startDate) {
      start.setDate(start.getDate() - start.getDay()); // Start of week (Sunday)
    }
    
    const end = new Date(start);
    end.setDate(start.getDate() + 6); // End of week (Saturday)
    
    const startDateStr = start.toISOString().split('T')[0];
    const endDateStr = end.toISOString().split('T')[0];
    
    const localDb = databaseConfig.getLocalConnection();
    const attendanceRepository = localDb.getRepository(Attendance);
    const studentRepository = localDb.getRepository(Student);

    // Get students (optionally filtered by class)
    let studentQuery = { school_id: req.user.school_id, status: 'active' };
    if (className) {
      studentQuery.class_name = className;
    }

    const students = await studentRepository.find({ where: studentQuery });
    const studentTokens = students.map(s => s.student_token);

    // Get attendance records for the week
    const attendanceRecords = await attendanceRepository
      .createQueryBuilder('attendance')
      .where('attendance.school_id = :schoolId', { schoolId: req.user.school_id })
      .andWhere('attendance.att_date >= :startDate', { startDate: startDateStr })
      .andWhere('attendance.att_date <= :endDate', { endDate: endDateStr })
      .andWhere('attendance.student_token IN (:...studentTokens)', { studentTokens })
      .getMany();

    // Group by date
    const dailyStats = {};
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const dayRecords = attendanceRecords.filter(r => r.att_date === dateStr);
      
      dailyStats[dateStr] = {
        date: dateStr,
        day_of_week: d.toLocaleDateString('en-US', { weekday: 'long' }),
        total_records: dayRecords.length,
        present: dayRecords.filter(r => r.status === 'present').length,
        absent: dayRecords.filter(r => r.status === 'absent').length,
        late: dayRecords.filter(r => r.status === 'late').length,
        excused: dayRecords.filter(r => r.status === 'excused').length
      };
    }

    // Weekly summary
    const weeklyTotals = {
      total_records: attendanceRecords.length,
      present: attendanceRecords.filter(r => r.status === 'present').length,
      absent: attendanceRecords.filter(r => r.status === 'absent').length,
      late: attendanceRecords.filter(r => r.status === 'late').length,
      excused: attendanceRecords.filter(r => r.status === 'excused').length
    };

    const avgAttendanceRate = weeklyTotals.total_records > 0 
      ? `${((weeklyTotals.present + weeklyTotals.late) / weeklyTotals.total_records * 100).toFixed(2)}%`
      : '0.00%';

    res.json({
      week_period: {
        start_date: startDateStr,
        end_date: endDateStr
      },
      className: className || 'All Classes',
      weekly_summary: {
        ...weeklyTotals,
        average_attendance_rate: avgAttendanceRate
      },
      daily_breakdown: Object.values(dailyStats),
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error generating weekly attendance report', {
      error: error.message,
      startDate: req.query.startDate,
      className: req.query.className,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to generate weekly attendance report',
      code: 'WEEKLY_REPORT_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;