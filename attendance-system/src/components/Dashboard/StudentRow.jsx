import React from 'react';

const StudentRow = React.memo(({ student, onStatusChange, onNoteChange }) => {
  return (
    <tr className="border-b border-gray-200 bg-white">
      <td className="px-5 py-5 text-sm">
        <p className="text-gray-900 whitespace-no-wrap">{student.name}</p>
        <p className="text-gray-600 whitespace-no-wrap text-xs">{student.studentId}</p>
      </td>
      <td className="px-5 py-5 text-sm">
        <div className="flex flex-wrap justify-center gap-2">
          <button
            onClick={() => onStatusChange(student.id, 'present')}
            className={`px-2 py-1 rounded-full text-xs ${student.status === 'present' ? 'bg-green-500 text-white' : 'bg-gray-200'}`}
          >
            Present
          </button>
          <button
            onClick={() => onStatusChange(student.id, 'absent')}
            className={`px-2 py-1 rounded-full text-xs ${student.status === 'absent' ? 'bg-red-500 text-white' : 'bg-gray-200'}`}
          >
            Absent
          </button>
          <button
            onClick={() => onStatusChange(student.id, 'late')}
            className={`px-2 py-1 rounded-full text-xs ${student.status === 'late' ? 'bg-orange-500 text-white' : 'bg-gray-200'}`}
          >
            Late
          </button>
          <button
            onClick={() => onStatusChange(student.id, 'unknown')}
            className={`px-2 py-1 rounded-full text-xs ${student.status === 'unknown' ? 'bg-yellow-500 text-white' : 'bg-gray-200'}`}
          >
            Unknown
          </button>
        </div>
      </td>
      <td className="px-5 py-5 text-sm">
        <input
          type="text"
          value={student.notes}
          onChange={(e) => onNoteChange(student.id, e.target.value)}
          className="w-full px-2 py-1 border rounded"
          placeholder="Optional notes"
        />
      </td>
    </tr>
  );
});

export default StudentRow;
