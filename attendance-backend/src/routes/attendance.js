const express = require('express');
const router = express.Router();
const { getAttendanceByDate } = require('../services/privacyEngine');
const { handleVersionedUpdate, handleVersionedGet, handleVersionHistory } = require('../utils/versionedRouteHandlers');
const { versionControl } = require('../middleware/versionControl');
const csv = require('fast-csv');
const fs = require('fs');
const path = require('path');
const { body, param, validationResult } = require('express-validator');
const debug = require('debug')('attendance:attendance-routes');

// Middleware to handle validation results
const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    next();
};

// Apply version control middleware
router.use(versionControl());

// Get attendance record with version
router.get('/:id', [
    param('id').isUUID(),
    handleValidationErrors
], async (req, res) => {
    try {
        const result = await handleVersionedGet(req.db, 'attendance', req.params.id);
        res.json(result);
    } catch (error) {
        debug('Error getting attendance record:', error);
        res.status(error.message === 'Record not found' ? 404 : 500)
           .json({ error: error.message });
    }
});

// Update attendance with version control
router.put('/:id', [
    param('id').isUUID(),
    body('data').isObject(),
    body('version').isInt(),
    handleValidationErrors
], async (req, res) => {
    try {
        const { id } = req.params;
        const { data, version } = req.body;
        
        const result = await handleVersionedUpdate(req.db, 'attendance', id, data, version);
        res.json(result);
    } catch (error) {
        debug('Error updating attendance record:', error);
        res.status(error.message.includes('Version') ? 409 : 500) // 409 for conflict
           .json({ error: error.message });
    }
});

// Get version history for attendance record
router.get('/:id/history', [
    param('id').isUUID(),
    handleValidationErrors
], async (req, res) => {
    try {
        const result = await handleVersionHistory(req.db, 'attendance', req.params.id);
        res.json(result);
    } catch (error) {
        debug('Error getting attendance history:', error);
        res.status(500).json({ error: error.message });
    }
});

// Create new attendance record with initial version
router.post('/', [
    body('data').isObject(),
    handleValidationErrors
], async (req, res) => {
    try {
        const { data } = req.body;
        const version = await req.db.conflictResolver.generateVersion();
        
        const result = await req.db.run(
            'INSERT INTO attendance (data, version) VALUES (?, ?)',
            [JSON.stringify(data), version]
        );
        
        await req.db.conflictResolver.saveVersion('attendance', result.lastID, version, data);
        
        res.status(201).json({
            success: true,
            data: { id: result.lastID, version, data }
        });
    } catch (error) {
        debug('Error creating attendance record:', error);
        res.status(500).json({ error: 'Failed to create attendance record' });
    }
});

// Batch create attendance records
router.post('/batch', [
    body('records').isArray(),
    body('records.*.data').isObject(),
    handleValidationErrors
], async (req, res) => {
    try {
        const { records } = req.body;

        const results = [];
        await req.db.beginTransaction();

        try {
            for (const record of records) {
                const version = await req.db.conflictResolver.generateVersion();
                const result = await req.db.run(
                    'INSERT INTO attendance (data, version) VALUES (?, ?)',
                    [JSON.stringify(record.data), version]
                );
                
                await req.db.conflictResolver.saveVersion('attendance', result.lastID, version, record.data);
                
                results.push({
                    id: result.lastID,
                    version,
                    data: record.data
                });
            }

            await req.db.commitTransaction();
            res.status(201).json({
                success: true,
                data: results
            });
        } catch (error) {
            await req.db.rollbackTransaction();
            throw error;
        }
    } catch (error) {
        debug('Error batch creating attendance records:', error);
        res.status(500).json({ error: 'Failed to create attendance records' });
    }
});

// Batch update attendance records
router.put('/batch', [
    body('records').isArray(),
    body('records.*.id').isUUID(),
    body('records.*.data').isObject(),
    body('records.*.version').isInt(),
    handleValidationErrors
], async (req, res) => {
    try {
        const { records } = req.body;

        const results = [];
        await req.db.beginTransaction();

        try {
            for (const { id, data, version } of records) {
                const result = await handleVersionedUpdate(req.db, 'attendance', id, data, version);
                results.push(result);
            }

            await req.db.commitTransaction();
            res.json({
                success: true,
                data: results
            });
        } catch (error) {
            await req.db.rollbackTransaction();
            throw error;
        }
    } catch (error) {
        debug('Error batch updating attendance records:', error);
        const status = error.message.includes('version') ? 409 : 500;
        res.status(status).json({ error: error.message });
    }
});

router.get('/export', async (req, res) => {
    const { date } = req.query; // Expecting date in YYYY-MM-DD format

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ success: false, error: 'Date query parameter in YYYY-MM-DD format is required.' });
    }

    try {
        const attendanceRecords = await getAttendanceByDate(date);

        if (attendanceRecords.length === 0) {
            return res.status(404).json({ success: false, error: 'No attendance records found for the specified date.' });
        }

        const tempDir = path.join(__dirname, '..', '..', 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir);
        }
        const filePath = path.join(tempDir, `attendance-${date}-${Date.now()}.csv`);
        const writableStream = fs.createWriteStream(filePath);

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="attendance-${date}.csv"`);

        const csvStream = csv.format({ headers: true });
        csvStream.pipe(writableStream);

        writableStream.on('finish', () => {
            const readStream = fs.createReadStream(filePath);
            readStream.pipe(res).on('finish', () => {
                fs.unlink(filePath, (err) => {
                    if (err) debug('Error deleting temp file:', err);
                });
            });
        });

        attendanceRecords.forEach(record => {
            csvStream.write({
                student_id: record.student_id,
                student_name: record.student_name,
                status: record.status,
                date: record.date,
                period: record.period,
                reason: record.reason_code,
            });
        });

        csvStream.end();

    } catch (error) {
        debug('Failed to export attendance:', error);
        res.status(500).json({ success: false, error: 'Failed to export attendance data.' });
    }
});

module.exports = router;
