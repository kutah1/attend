const express = require('express');
const LocalDatabase = require('../models/LocalDatabase');
const SyncService = require('../services/SyncService');
const AuthService = require('../middleware/auth');
const { syncRateLimit } = require('../middleware/security');
const config = require('../config');

const router = express.Router();
const authService = new AuthService();

/**
 * School-specific API routes for sync operations
 * Requires authentication and enforces RLS through school_id
 */

// Apply authentication middleware
router.use(authService.verifyToken);

// Apply sync rate limiting
router.use(syncRateLimit);

/**
 * Start sync process
 */
router.post('/sync', async (req, res) => {
  try {
    const { types, force } = req.body;
    const allowedTypes = ['student', 'attendance', 'class'];
    
    // Validate sync types
    let syncTypes = allowedTypes;
    if (types && Array.isArray(types)) {
      syncTypes = types.filter(type => allowedTypes.includes(type));
      if (syncTypes.length === 0) {
        return res.status(400).json({
          error: 'No valid sync types provided',
          code: 'INVALID_SYNC_TYPES',
          allowedTypes
        });
      }
    }
    
    // Initialize local database and sync service
    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();
    
    const syncService = new SyncService(localDb, config);
    await syncService.initialize(req.accessToken);
    
    // Start sync
    const results = await syncService.syncAll({
      types: syncTypes,
      force: Boolean(force)
    });
    
    await localDb.close();
    
    res.json({
      success: true,
      data: results,
      message: 'Sync completed successfully'
    });
    
  } catch (error) {
    console.error('Sync error:', error);
    
    if (error.message.includes('already in progress')) {
      return res.status(409).json({
        error: 'Sync already in progress',
        code: 'SYNC_IN_PROGRESS'
      });
    }
    
    if (error.message.includes('connection failed') || error.message.includes('User connection failed')) {
      return res.status(403).json({
        error: 'Cloud connection failed - check school access',
        code: 'CLOUD_CONNECTION_FAILED',
        details: error.message
      });
    }
    
    res.status(500).json({
      error: 'Sync failed',
      code: 'SYNC_ERROR',
      details: error.message
    });
  }
});

/**
 * Get sync status
 */
router.get('/sync/status', async (req, res) => {
  try {
    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();
    
    const syncService = new SyncService(localDb, config);
    const status = await syncService.getSyncStatus();
    
    // Get additional database stats
    const dbStats = await localDb.getStats();
    
    await localDb.close();
    
    res.json({
      success: true,
      data: {
        sync: status,
        database: dbStats,
        lastUpdated: new Date().toISOString()
      }
    });
    
  } catch (error) {
    console.error('Status check error:', error);
    res.status(500).json({
      error: 'Failed to get sync status',
      code: 'STATUS_ERROR',
      details: error.message
    });
  }
});

/**
 * Get local database statistics
 */
router.get('/stats', async (req, res) => {
  try {
    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();
    
    const stats = await localDb.getStats();
    const health = await localDb.healthCheck();
    
    await localDb.close();
    
    res.json({
      success: true,
      data: {
        ...stats,
        health,
        schoolId: req.user.schoolId
      }
    });
    
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      error: 'Failed to get statistics',
      code: 'STATS_ERROR',
      details: error.message
    });
  }
});

/**
 * Get recent attendance records (local)
 */
router.get('/attendance/recent', async (req, res) => {
  try {
    const { days = 7, limit = 100 } = req.query;
    const daysBack = Math.min(Math.max(parseInt(days) || 7, 1), 30);
    const recordLimit = Math.min(Math.max(parseInt(limit) || 100, 1), 1000);
    
    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();
    
    const cutoffDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000)
      .toISOString().split('T')[0];
    
    const records = await localDb.all(`
      SELECT a.*, s.full_name, s.local_id, c.class_name
      FROM attendance_local a
      JOIN students_local s ON a.student_token = s.student_token
      JOIN classes_local c ON s.class_token = c.class_token
      WHERE a.att_date >= ?
      ORDER BY a.att_date DESC, s.full_name ASC
      LIMIT ?
    `, [cutoffDate, recordLimit]);
    
    await localDb.close();
    
    res.json({
      success: true,
      data: records,
      meta: {
        daysBack,
        cutoffDate,
        count: records.length
      }
    });
    
  } catch (error) {
    console.error('Recent attendance error:', error);
    res.status(500).json({
      error: 'Failed to get recent attendance',
      code: 'ATTENDANCE_ERROR',
      details: error.message
    });
  }
});

/**
 * Mark attendance for students
 */
router.post('/attendance', async (req, res) => {
  try {
    const { records } = req.body;
    
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        error: 'Records array is required',
        code: 'INVALID_RECORDS'
      });
    }
    
    if (records.length > 1000) {
      return res.status(400).json({
        error: 'Too many records (max 1000 per request)',
        code: 'TOO_MANY_RECORDS'
      });
    }
    
    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();
    
    let processed = 0;
    let errors = [];
    
    await localDb.beginTransaction();
    
    try {
      for (const record of records) {
        try {
          const { studentToken, attDate, period, status, reasonCode } = record;
          
          // Validate required fields
          if (!studentToken || !attDate || !status) {
            errors.push(`Missing required fields in record: ${JSON.stringify(record)}`);
            continue;
          }
          
          if (!['present', 'absent', 'late'].includes(status)) {
            errors.push(`Invalid status '${status}' for student ${studentToken}`);
            continue;
          }
          
          // Verify student exists
          const student = await localDb.get(
            'SELECT student_token FROM students_local WHERE student_token = ?',
            [studentToken]
          );
          
          if (!student) {
            errors.push(`Student not found: ${studentToken}`);
            continue;
          }
          
          // Insert or update attendance
          await localDb.run(`
            INSERT OR REPLACE INTO attendance_local 
            (student_token, att_date, period, status, reason_code)
            VALUES (?, ?, ?, ?, ?)
          `, [studentToken, attDate, period || null, status, reasonCode || null]);
          
          // Add to outbox for sync
          await localDb.run(`
            INSERT INTO outbox (type, operation, payload)
            VALUES (?, ?, ?)
          `, ['attendance', 'insert', JSON.stringify({
            student_token: studentToken,
            att_date: attDate,
            period: period || null,
            status,
            reason_code: reasonCode || null
          })]);
          
          processed++;
          
        } catch (recordError) {
          errors.push(`Error processing record ${JSON.stringify(record)}: ${recordError.message}`);
        }
      }
      
      await localDb.commitTransaction();
      
    } catch (transactionError) {
      await localDb.rollbackTransaction();
      throw transactionError;
    }
    
    await localDb.close();
    
    res.json({
      success: true,
      data: {
        processed,
        total: records.length,
        errors: errors.length,
        errorDetails: errors.slice(0, 10) // Limit error details
      },
      message: `Processed ${processed}/${records.length} attendance records`
    });
    
  } catch (error) {
    console.error('Attendance marking error:', error);
    res.status(500).json({
      error: 'Failed to mark attendance',
      code: 'ATTENDANCE_MARK_ERROR',
      details: error.message
    });
  }
});

/**
 * Get students by class (local data with names)
 */
router.get('/students/by-class/:classToken', async (req, res) => {
  try {
    const { classToken } = req.params;
    
    if (!classToken) {
      return res.status(400).json({
        error: 'Class token is required',
        code: 'MISSING_CLASS_TOKEN'
      });
    }
    
    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();
    
    const students = await localDb.all(`
      SELECT s.student_token, s.local_id, s.full_name, s.status,
             c.class_name, c.class_token
      FROM students_local s
      JOIN classes_local c ON s.class_token = c.class_token
      WHERE s.class_token = ? AND s.status = 'active'
      ORDER BY s.full_name ASC
    `, [classToken]);
    
    await localDb.close();
    
    res.json({
      success: true,
      data: students,
      meta: {
        classToken,
        count: students.length
      }
    });
    
  } catch (error) {
    console.error('Get students error:', error);
    res.status(500).json({
      error: 'Failed to get students',
      code: 'GET_STUDENTS_ERROR',
      details: error.message
    });
  }
});

/**
 * Get all classes (local data)
 */
router.get('/classes', async (req, res) => {
  try {
    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();
    
    const classes = await localDb.all(`
      SELECT c.class_token, c.class_name,
             COUNT(s.student_token) as student_count,
             COUNT(CASE WHEN s.status = 'active' THEN 1 END) as active_students
      FROM classes_local c
      LEFT JOIN students_local s ON c.class_token = s.class_token
      GROUP BY c.class_token, c.class_name
      ORDER BY c.class_name ASC
    `);
    
    await localDb.close();
    
    res.json({
      success: true,
      data: classes,
      meta: {
        count: classes.length
      }
    });
    
  } catch (error) {
    console.error('Get classes error:', error);
    res.status(500).json({
      error: 'Failed to get classes',
      code: 'GET_CLASSES_ERROR',
      details: error.message
    });
  }
});

module.exports = router;
