import React from 'react';
import StudentAttendanceRow from './StudentAttendanceRow';
import { Card, CardContent } from '../../../components/ui/Card';

const AttendanceList = ({ attendanceRecords, onMarkAttendance, onAddNote, isProcessing }) => {
  return (
    <Card className="mt-4">
      <CardContent className="p-0">
        {attendanceRecords.length === 0 ? (
          <p className="p-4 text-center text-gray-500">No students found for this class or date.</p>
        ) : (
          <div>
            {attendanceRecords.map(record => (
                <StudentAttendanceRow
                  key={record.student_id}
                  attendanceRecord={record}
                  onMarkAttendance={onMarkAttendance}
                  onAddNote={onAddNote}
                  isProcessing={isProcessing}
                />
              ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AttendanceList;
