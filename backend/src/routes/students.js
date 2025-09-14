const express = require('express');
const { body, validationResult, param } = require('express-validator');
const { authenticate, authorize } = require('../middleware/auth');
const databaseConfig = require('../config/database');
const Student = require('../entities/Student');
const Class = require('../entities/Class');
const logger = require('../utils/logger');
const crypto = require('crypto');

const router = express.Router();

// All student routes require authentication
router.use(authenticate);

/**
 * Get all students for the authenticated user's school
 * GET /api/students
 */
router.get('/', async (req, res) => {
  try {
    const localDb = databaseConfig.getLocalConnection();
    const studentRepository = localDb.getRepository(Student);

    const students = await studentRepository.find({
      where: { school_id: req.user.school_id },
      order: { class_name: 'ASC', full_name: 'ASC' }
    });

    logger.info('Students retrieved', {
      count: students.length,
      userId: req.user.id,
      schoolId: req.user.school_id,
      requestId: req.requestId
    });

    res.json({
      students: students.map(student => ({
        id: student.id,
        local_id: student.local_id,
        full_name: student.full_name,
        class_name: student.class_name,
        status: student.status,
        created_at: student.created_at,
        isActive: student.isActive
      })),
      total: students.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving students', {
      error: error.message,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve students',
      code: 'STUDENTS_FETCH_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Create a new student
 * POST /api/students
 */
router.post('/', [
  body('local_id').notEmpty().withMessage('Student local ID is required'),
  body('full_name').isLength({ min: 2, max: 200 }).withMessage('Full name must be 2-200 characters'),
  body('class_name').notEmpty().withMessage('Class name is required'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Status must be active or inactive')
], authorize(['headteacher']), async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array(),
        timestamp: new Date().toISOString()
      });
    }

    const { local_id, full_name, class_name, status = 'active' } = req.body;
    const localDb = databaseConfig.getLocalConnection();
    const studentRepository = localDb.getRepository(Student);

    // Check if student already exists
    const existingStudent = await studentRepository.findOne({
      where: { local_id, school_id: req.user.school_id }
    });

    if (existingStudent) {
      return res.status(409).json({
        error: 'Student with this local ID already exists',
        code: 'STUDENT_EXISTS',
        existing: {
          id: existingStudent.id,
          full_name: existingStudent.full_name,
          class_name: existingStudent.class_name
        },
        timestamp: new Date().toISOString()
      });
    }

    // Generate tokens
    const studentToken = crypto.createHash('sha256')
      .update(`${local_id}:${req.user.school_id}:student`)
      .digest('hex');

    const classToken = crypto.createHash('sha256')
      .update(`${class_name}:${req.user.school_id}:class`)
      .digest('hex');

    // Create new student (using repository.create for EntitySchema)
    const studentData = {
      student_token: studentToken,
      local_id: local_id,
      full_name: full_name,
      class_token: classToken,
      class_name: class_name,
      school_id: req.user.school_id,
      status: status,
      effective_from: new Date().toISOString().split('T')[0]
    };

    const savedStudent = await studentRepository.save(studentData);

    logger.info('Student created successfully', {
      studentId: savedStudent.id,
      localId: local_id,
      className: class_name,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(201).json({
      message: 'Student created successfully',
      student: {
        id: savedStudent.id,
        local_id: savedStudent.local_id,
        full_name: savedStudent.full_name,
        class_name: savedStudent.class_name,
        student_token: savedStudent.student_token.substring(0, 8) + '...', // Partial token for verification
        status: savedStudent.status,
        created_at: savedStudent.created_at
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error creating student', {
      error: error.message,
      stack: error.stack,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to create student',
      code: 'STUDENT_CREATE_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get students by class
 * GET /api/students/class/:className
 */
router.get('/class/:className', [
  param('className').notEmpty().withMessage('Class name is required')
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
    const localDb = databaseConfig.getLocalConnection();
    const studentRepository = localDb.getRepository(Student);

    const students = await studentRepository.find({
      where: { 
        class_name: className, 
        school_id: req.user.school_id,
        status: 'active'
      },
      order: { full_name: 'ASC' }
    });

    logger.info('Students retrieved by class', {
      className,
      count: students.length,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.json({
      class_name: className,
      students: students.map(student => ({
        id: student.id,
        local_id: student.local_id,
        full_name: student.full_name,
        status: student.status,
        created_at: student.created_at
      })),
      total: students.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving students by class', {
      error: error.message,
      className: req.params.className,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve students by class',
      code: 'STUDENTS_CLASS_FETCH_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Get database statistics
 * GET /api/students/stats
 */
router.get('/stats', async (req, res) => {
  try {
    const localDb = databaseConfig.getLocalConnection();
    const studentRepository = localDb.getRepository(Student);

    const [
      totalStudents,
      activeStudents,
      classSummary
    ] = await Promise.all([
      studentRepository.count({ where: { school_id: req.user.school_id } }),
      studentRepository.count({ where: { school_id: req.user.school_id, status: 'active' } }),
      studentRepository
        .createQueryBuilder('student')
        .select('student.class_name', 'class_name')
        .addSelect('COUNT(*)', 'total')
        .addSelect('SUM(CASE WHEN student.status = "active" THEN 1 ELSE 0 END)', 'active')
        .where('student.school_id = :schoolId', { schoolId: req.user.school_id })
        .groupBy('student.class_name')
        .orderBy('student.class_name', 'ASC')
        .getRawMany()
    ]);

    res.json({
      overview: {
        total_students: totalStudents,
        active_students: activeStudents,
        inactive_students: totalStudents - activeStudents
      },
      by_class: classSummary,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving student statistics', {
      error: error.message,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve statistics',
      code: 'STATS_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;