const express = require('express');
const router = express.Router();
const LocalDatabase = require('../models/LocalDatabase');
const AuthService = require('../middleware/auth');
const config = require('../config');

const authService = new AuthService();

// Apply authentication middleware
router.use(authService.verifyToken);

/**
 * Update a record with conflict detection
 */
router.put('/:table/:id', async (req, res) => {
  try {
    const { table, id } = req.params;
    const { changes, baseVersion } = req.body;

    if (!baseVersion) {
      return res.status(400).json({
        error: 'baseVersion is required for updates to handle conflicts'
      });
    }

    const allowedTables = ['students_local', 'attendance_local', 'classes_local'];
    if (!allowedTables.includes(table)) {
      return res.status(400).json({
        error: 'Invalid table name',
        allowedTables
      });
    }

    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();

    try {
      const result = await localDb.updateWithConflictCheck(
        table,
        id,
        changes,
        baseVersion
      );

      // Add to outbox for sync
      await localDb.run(
        'INSERT INTO outbox (type, operation, payload) VALUES (?, ?, ?)',
        [table.replace('_local', ''), 'update', JSON.stringify(result)]
      );

      res.json({
        success: true,
        data: result
      });
    } catch (err) {
      if (err.message.includes('conflict')) {
        const currentVersion = await localDb.getCurrentVersion(table, id);
        const versionHistory = await localDb.getVersionHistory(table, id);

        res.status(409).json({
          error: 'Conflict detected',
          code: 'UPDATE_CONFLICT',
          currentVersion,
          versionHistory
        });
      } else {
        throw err;
      }
    } finally {
      await localDb.close();
    }
  } catch (error) {
    console.error('Update error:', error);
    res.status(500).json({
      error: 'Failed to update record',
      code: 'UPDATE_ERROR',
      details: error.message
    });
  }
});

/**
 * Get current version of a record
 */
router.get('/:table/:id/version', async (req, res) => {
  try {
    const { table, id } = req.params;

    const allowedTables = ['students_local', 'attendance_local', 'classes_local'];
    if (!allowedTables.includes(table)) {
      return res.status(400).json({
        error: 'Invalid table name',
        allowedTables
      });
    }

    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();

    const version = await localDb.getCurrentVersion(table, id);
    
    await localDb.close();

    if (!version) {
      return res.status(404).json({
        error: 'Record not found',
        code: 'RECORD_NOT_FOUND'
      });
    }

    res.json({
      success: true,
      data: { version }
    });
  } catch (error) {
    console.error('Get version error:', error);
    res.status(500).json({
      error: 'Failed to get record version',
      code: 'GET_VERSION_ERROR',
      details: error.message
    });
  }
});

/**
 * Get version history of a record
 */
router.get('/:table/:id/history', async (req, res) => {
  try {
    const { table, id } = req.params;

    const allowedTables = ['students_local', 'attendance_local', 'classes_local'];
    if (!allowedTables.includes(table)) {
      return res.status(400).json({
        error: 'Invalid table name',
        allowedTables
      });
    }

    const localDb = new LocalDatabase(config.database.localDbPath);
    await localDb.initialize();

    const history = await localDb.getVersionHistory(table, id);
    
    await localDb.close();

    res.json({
      success: true,
      data: history
    });
  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({
      error: 'Failed to get version history',
      code: 'GET_HISTORY_ERROR',
      details: error.message
    });
  }
});

module.exports = router;