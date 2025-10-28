import React from 'react';
import StudentAttendanceRow from './StudentAttendanceRow';
import { Card, CardContent } from '../../../components/ui/Card';

const AttendanceList = ({ students, attendanceRecords, onMarkAttendance, onAddNote, isProcessing }) => {
  return (
    <Card className="mt-4">
      <CardContent className="p-0">
        {students.length === 0 ? (
          <p className="p-4 text-center text-gray-500">No students found for this class.</p>
        ) : (
          <div>
            {students.map(student => {
              const record = attendanceRecords.find(r => r.student_code === student.student_code);
              return (
                <StudentAttendanceRow
                  key={student.id}
                  student={student}
                  attendanceRecord={record}
                  onMarkAttendance={onMarkAttendance}
                  onAddNote={onAddNote}
                  isProcessing={isProcessing}
                />
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AttendanceList;
