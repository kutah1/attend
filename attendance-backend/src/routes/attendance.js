const express = require('express');
const router = express.Router();
const { getAttendanceByDate } = require('../services/privacyEngine');
const { handleVersionedUpdate, handleVersionedGet, handleVersionHistory } = require('../utils/versionedRouteHandlers');
const { versionControl } = require('../middleware/versionControl');
const csv = require('fast-csv');
const fs = require('fs');
const path = require('path');

// Apply version control middleware
router.use(versionControl());

// Get attendance record with version
router.get('/:id', async (req, res) => {
    try {
        const result = await handleVersionedGet(req.db, 'attendance', req.params.id);
        res.json(result);
    } catch (error) {
        res.status(error.message === 'Record not found' ? 404 : 500)
           .json({ error: error.message });
    }
});

// Update attendance with version control
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { data, version } = req.body;
        
        const result = await handleVersionedUpdate(req.db, 'attendance', id, data, version);
        res.json(result);
    } catch (error) {
        res.status(error.message.includes('Version') ? 400 : 500)
           .json({ error: error.message });
    }
});

// Get version history for attendance record
router.get('/:id/history', async (req, res) => {
    try {
        const result = await handleVersionHistory(req.db, 'attendance', req.params.id);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create new attendance record with initial version
router.post('/', async (req, res) => {
    try {
        const { data } = req.body;
        const version = await req.db.conflictResolver.generateVersion();
        
        const result = await req.db.run(
            'INSERT INTO attendance (data, version) VALUES (?, ?)',
            [JSON.stringify(data), version]
        );
        
        await req.db.conflictResolver.saveVersion('attendance', result.id, version, data);
        
        res.status(201).json({
            success: true,
            data: { id: result.id, version, data }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create attendance record' });
    }
});

// Batch create attendance records
router.post('/batch', async (req, res) => {
    try {
        const { records } = req.body;
        if (!Array.isArray(records)) {
            return res.status(400).json({ error: 'Records must be an array' });
        }

        const results = [];
        await req.db.beginTransaction();

        try {
            for (const record of records) {
                const version = await req.db.conflictResolver.generateVersion();
                const result = await req.db.run(
                    'INSERT INTO attendance (data, version) VALUES (?, ?)',
                    [JSON.stringify(record), version]
                );
                
                await req.db.conflictResolver.saveVersion('attendance', result.id, version, record);
                
                results.push({
                    id: result.id,
                    version,
                    data: record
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
        res.status(500).json({ error: 'Failed to create attendance records' });
    }
});

// Batch update attendance records
router.put('/batch', async (req, res) => {
    try {
        const { records } = req.body;
        if (!Array.isArray(records)) {
            return res.status(400).json({ error: 'Records must be an array' });
        }

        const results = [];
        await req.db.beginTransaction();

        try {
            for (const { id, data, version } of records) {
                if (!id || !version) {
                    throw new Error('Each record must have id and version');
                }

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
        const status = error.message.includes('version') ? 400 : 500;
        res.status(status).json({ error: error.message });
    }
});

router.get('/export', async (req, res) => {
    const { date } = req.query; // Expecting date in YYYY-MM-DD format

    if (!date) {
        return res.status(400).json({ success: false, error: 'Date query parameter is required.' });
    }

    try {
        const attendanceRecords = await getAttendanceByDate(date);

        if (attendanceRecords.length === 0) {
            return res.status(404).json({ success: false, error: 'No attendance records found for the specified date.' });
        }

        const filePath = path.join(__dirname, '..', '..', 'temp', `attendance-${date}.csv`);
        const writableStream = fs.createWriteStream(filePath);

        const csvStream = csv.format({ headers: true });
        csvStream.pipe(writableStream).on('finish', () => {
            res.download(filePath, `attendance-${date}.csv`, (err) => {
                if (err) {
                    console.error('Error sending attendance file:', err);
                }
                // Clean up the file
                fs.unlinkSync(filePath);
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
        console.error('Failed to export attendance:', error);
        res.status(500).json({ success: false, error: 'Failed to export attendance data.' });
    }
});

module.exports = router;
