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

/**
 * Get student by ID
 * GET /api/students/:id
 */
router.get('/:id', [
  param('id').isInt({ min: 1 }).withMessage('Student ID must be a positive integer')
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
    const studentRepository = localDb.getRepository(Student);

    const student = await studentRepository.findOne({
      where: { 
        id: parseInt(id),
        school_id: req.user.school_id 
      }
    });

    if (!student) {
      return res.status(404).json({
        error: 'Student not found',
        code: 'STUDENT_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    logger.info('Student retrieved by ID', {
      studentId: student.id,
      localId: student.local_id,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.json({
      student: {
        id: student.id,
        local_id: student.local_id,
        full_name: student.full_name,
        class_name: student.class_name,
        student_token: student.student_token.substring(0, 8) + '...', // Partial token for verification
        status: student.status,
        created_at: student.created_at,
        updated_at: student.updated_at,
        isActive: student.isActive
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error retrieving student by ID', {
      error: error.message,
      studentId: req.params.id,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to retrieve student',
      code: 'STUDENT_FETCH_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Update student by ID
 * PUT /api/students/:id
 */
router.put('/:id', [
  param('id').isInt({ min: 1 }).withMessage('Student ID must be a positive integer'),
  body('full_name').optional().isLength({ min: 2, max: 200 }).withMessage('Full name must be 2-200 characters'),
  body('class_name').optional().notEmpty().withMessage('Class name cannot be empty'),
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

    const { id } = req.params;
    const { full_name, class_name, status } = req.body;
    const localDb = databaseConfig.getLocalConnection();
    const studentRepository = localDb.getRepository(Student);

    // Find student
    const student = await studentRepository.findOne({
      where: { 
        id: parseInt(id),
        school_id: req.user.school_id 
      }
    });

    if (!student) {
      return res.status(404).json({
        error: 'Student not found',
        code: 'STUDENT_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    // Update fields if provided
    const updates = {};
    if (full_name !== undefined) updates.full_name = full_name;
    if (class_name !== undefined) {
      updates.class_name = class_name;
      // Regenerate class token if class changed
      updates.class_token = crypto.createHash('sha256')
        .update(`${class_name}:${req.user.school_id}:class`)
        .digest('hex');
    }
    if (status !== undefined) updates.status = status;

    // Update student
    await studentRepository.update(
      { id: parseInt(id), school_id: req.user.school_id },
      updates
    );

    // Fetch updated student
    const updatedStudent = await studentRepository.findOne({
      where: { 
        id: parseInt(id),
        school_id: req.user.school_id 
      }
    });

    logger.info('Student updated successfully', {
      studentId: updatedStudent.id,
      localId: updatedStudent.local_id,
      updates: Object.keys(updates),
      userId: req.user.id,
      requestId: req.requestId
    });

    res.json({
      message: 'Student updated successfully',
      student: {
        id: updatedStudent.id,
        local_id: updatedStudent.local_id,
        full_name: updatedStudent.full_name,
        class_name: updatedStudent.class_name,
        student_token: updatedStudent.student_token.substring(0, 8) + '...', // Partial token for verification
        status: updatedStudent.status,
        created_at: updatedStudent.created_at,
        updated_at: updatedStudent.updated_at,
        isActive: updatedStudent.isActive
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error updating student', {
      error: error.message,
      studentId: req.params.id,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to update student',
      code: 'STUDENT_UPDATE_ERROR',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Delete student by ID
 * DELETE /api/students/:id
 */
router.delete('/:id', [
  param('id').isInt({ min: 1 }).withMessage('Student ID must be a positive integer')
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

    const { id } = req.params;
    const localDb = databaseConfig.getLocalConnection();
    const studentRepository = localDb.getRepository(Student);

    // Find student before deletion
    const student = await studentRepository.findOne({
      where: { 
        id: parseInt(id),
        school_id: req.user.school_id 
      }
    });

    if (!student) {
      return res.status(404).json({
        error: 'Student not found',
        code: 'STUDENT_NOT_FOUND',
        timestamp: new Date().toISOString()
      });
    }

    // Delete student
    await studentRepository.delete({
      id: parseInt(id),
      school_id: req.user.school_id
    });

    logger.info('Student deleted successfully', {
      studentId: student.id,
      localId: student.local_id,
      fullName: student.full_name,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.json({
      message: 'Student deleted successfully',
      deletedStudent: {
        id: student.id,
        local_id: student.local_id,
        full_name: student.full_name
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error deleting student', {
      error: error.message,
      studentId: req.params.id,
      userId: req.user.id,
      requestId: req.requestId
    });

    res.status(500).json({
      error: 'Failed to delete student',
      code: 'STUDENT_DELETE_ERROR',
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

module.exports = router;