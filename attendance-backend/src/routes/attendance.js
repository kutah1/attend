const express = require('express');
const router = express.Router();
const { getAttendanceByDate } = require('../services/privacyEngine');
const csv = require('fast-csv');
const fs = require('fs');
const path = require('path');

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
