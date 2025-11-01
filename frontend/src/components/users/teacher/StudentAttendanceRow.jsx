import React from 'react';
import { Button } from '../../../components/ui/Button';
import { cn } from '../../../utils/cn';

const StudentAttendanceRow = ({ attendanceRecord, onMarkAttendance, onAddNote, isProcessing }) => {
  const status = attendanceRecord?.status || 'not_marked';

  const getStatusButtonClass = (buttonStatus) => {
    return cn(
      "px-3 py-1 rounded-full text-xs font-medium transition-colors",
      {
        "bg-green-500 text-white hover:bg-green-600": status === buttonStatus && status === 'present',
        "bg-red-500 text-white hover:bg-red-600": status === buttonStatus && status === 'absent',
        "bg-yellow-500 text-white hover:bg-yellow-600": status === buttonStatus && status === 'late',
        "bg-gray-200 text-gray-700 hover:bg-gray-300": status !== buttonStatus,
      }
    );
  };

  return (
    <div className="flex items-center justify-between py-3 px-4 border-b last:border-b-0">
      <div className="flex-1">
        <p className="font-medium text-sm">{`${attendanceRecord.first_name} ${attendanceRecord.last_name}`}</p>
        <p className="text-xs text-gray-500">{attendanceRecord.student_code}</p>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          className={getStatusButtonClass('present')}
          onClick={() => onMarkAttendance(attendanceRecord.student_code, 'present')}
          disabled={isProcessing}
        >
          Present
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className={getStatusButtonClass('absent')}
          onClick={() => onMarkAttendance(attendanceRecord.student_code, 'absent')}
          disabled={isProcessing}
        >
          Absent
        </Button>
        {/* Add more status buttons as needed, e.g., Late, Excused */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onAddNote(attendanceRecord.student_id, attendanceRecord?.notes || '')}
          disabled={isProcessing}
        >
          Note
        </Button>
      </div>
    </div>
  );
};

export default StudentAttendanceRow;
