
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import attendanceService from '../services/attendanceService';
import studentService from '../services/studentService';
import classService from '../services/classService';
import { useAuthStore } from '../store/authStore';

const AttendanceForm = () => {
  const { classId } = useParams();
  const [students, setStudents] = useState([]);
  const [classData, setClassData] = useState(null);
  const [attendanceData, setAttendanceData] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const { user } = useAuthStore();

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const classResult = await classService.getClassById(classId);
        setClassData(classResult);

        const studentsResult = await studentService.getStudentsByClass(classId);
        setStudents(studentsResult);

        const attendanceResult = await attendanceService.getClassAttendance(classId, date);
        const attendanceMap = {};
        attendanceResult.forEach(record => {
          attendanceMap[record.student_code] = record.status;
        });
        setAttendanceData(attendanceMap);
      } catch (err) {
        setError('Failed to load attendance data.');
      } finally {
        setLoading(false);
      }
    };
    if (classId) {
      loadData();
    }
  }, [classId, date]);

  const handleStatusChange = (studentCode, status) => {
    setAttendanceData(prev => ({
      ...prev,
      [studentCode]: status
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const records = students.map(student => ({
        student_code: student.student_code,
        status: attendanceData[student.student_code] || 'absent',
      }));
      await attendanceService.markBulkAttendance(records, user.employeeId, date, user.school_id);
      toast.success('Attendance saved successfully');
    } catch (err) {
      toast.error('Failed to save attendance.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>{error}</div>;
  }

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">{classData?.name} Attendance</h2>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border rounded px-3 py-2 text-sm" />
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white">
            <thead>
              <tr>
                <th className="py-2 px-4 border-b text-left">Student</th>
                <th className="py-2 px-4 border-b text-left">Present</th>
                <th className="py-2 px-4 border-b text-left">Absent</th>
                <th className="py-2 px-4 border-b text-left">Late</th>
              </tr>
            </thead>
            <tbody>
              {students.map(student => (
                <tr key={student.id}>
                  <td className="py-3 px-4 border-b">{student.first_name} {student.last_name}</td>
                  <td className="py-3 px-4 border-b">
                    <input type="radio" name={`attendance-${student.id}`} checked={attendanceData[student.student_code] === 'present'} onChange={() => handleStatusChange(student.student_code, 'present')} />
                  </td>
                  <td className="py-3 px-4 border-b">
                    <input type="radio" name={`attendance-${student.id}`} checked={attendanceData[student.student_code] === 'absent' || !attendanceData[student.student_code]} onChange={() => handleStatusChange(student.student_code, 'absent')} />
                  </td>
                  <td className="py-3 px-4 border-b">
                    <input type="radio" name={`attendance-${student.id}`} checked={attendanceData[student.student_code] === 'late'} onChange={() => handleStatusChange(student.student_code, 'late')} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-end mt-6">
          <button type="submit" disabled={submitting} className="px-4 py-2 rounded bg-blue-600 text-white">
            {submitting ? 'Saving...' : 'Save Attendance'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AttendanceForm;
