/**
 * AttendanceForm Component
 * 
 * Enhanced attendance marking form with offline-first capability and sync status
 */

import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { localAttendanceService } from '../services/localAttendanceService';
import { localStudentService } from '../services/localStudentService';
import { localClassService } from '../services/localClassService';
import { useServiceStatus } from '../contexts/ServiceStatusContext';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import ErrorMessage from '../components/ui/ErrorMessage';
import SyncStatusIndicator from '../components/ui/SyncStatusIndicator';

const AttendanceForm = () => {
  const { classId } = useParams();
  const [students, setStudents] = useState([]);
  const [classData, setClassData] = useState(null);
  const [attendanceData, setAttendanceData] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  
  // Get service status from context
  const { isOnline, pendingChanges } = useServiceStatus();

  // Load class data and students
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // Get class data
        const classResult = await localClassService.getById(classId);
        if (!classResult) {
          throw new Error('Class not found');
        }
        setClassData(classResult);
        
        // Get students in this class
        const studentsResult = await localStudentService.getByClassId(classId);
        setStudents(studentsResult);
        
        // Get today's attendance records
        const attendanceResult = await localAttendanceService.getByDateAndClass(date, classId);
        
        // Convert to map for easy lookup
        const attendanceMap = {};
        attendanceResult.forEach(record => {
          attendanceMap[record.studentId] = record.status;
        });
        setAttendanceData(attendanceMap);
        
      } catch (err) {
        console.error('Error loading attendance data:', err);
        setError('Failed to load attendance data. ' + err.message);
      } finally {
        setLoading(false);
      }
    };
    
    loadData();
  }, [classId, date]);

  // Handle attendance status change
  const handleStatusChange = (studentId, status) => {
    setAttendanceData(prev => ({
      ...prev,
      [studentId]: status
    }));
  };

  // Submit attendance records
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      // Prepare attendance records
      const records = students.map(student => ({
        studentId: student.id,
        classId,
        date,
        status: attendanceData[student.id] || 'absent', // Default to absent
        timestamp: new Date().toISOString()
      }));
      
      // Save attendance records
      await localAttendanceService.saveMany(records);
      
      toast.success('Attendance saved successfully' + (!isOnline ? ' (offline)' : ''));
      
      // If there are pending changes and we're offline, inform the user
      if (pendingChanges > 0 && !isOnline) {
        toast.info('Changes will sync when you are back online');
      }
      
    } catch (err) {
      console.error('Error saving attendance:', err);
      toast.error('Failed to save attendance: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Loading state
  if (loading) {
    return <LoadingSpinner text="Loading attendance data..." />;
  }

  // Error state
  if (error) {
    return (
      <ErrorMessage 
        message="Failed to load attendance data" 
        details={error}
        onRetry={() => window.location.reload()}
      />
    );
  }

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">{classData?.name} Attendance</h2>
          <p className="text-gray-600">
            {classData?.grade} • {new Date(date).toLocaleDateString('en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </p>
        </div>
        
        <div className="flex flex-col items-end gap-2">
          {/* Sync status indicator */}
          <SyncStatusIndicator />
          
          {/* Date picker */}
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="border rounded px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Attendance Form */}
      <form onSubmit={handleSubmit}>
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white">
            <thead className="bg-gray-50">
              <tr>
                <th className="py-2 px-4 border-b text-left">Student</th>
                <th className="py-2 px-4 border-b text-left">Present</th>
                <th className="py-2 px-4 border-b text-left">Absent</th>
                <th className="py-2 px-4 border-b text-left">Late</th>
                <th className="py-2 px-4 border-b text-left">Excused</th>
              </tr>
            </thead>
            <tbody>
              {students.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-4 text-center text-gray-500">
                    No students found in this class
                  </td>
                </tr>
              ) : (
                students.map(student => (
                  <tr key={student.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 border-b">
                      {student.firstName} {student.lastName}
                    </td>
                    <td className="py-3 px-4 border-b">
                      <input
                        type="radio"
                        name={`attendance-${student.id}`}
                        checked={attendanceData[student.id] === 'present'}
                        onChange={() => handleStatusChange(student.id, 'present')}
                        className="form-radio h-4 w-4 text-blue-600"
                      />
                    </td>
                    <td className="py-3 px-4 border-b">
                      <input
                        type="radio"
                        name={`attendance-${student.id}`}
                        checked={attendanceData[student.id] === 'absent' || !attendanceData[student.id]}
                        onChange={() => handleStatusChange(student.id, 'absent')}
                        className="form-radio h-4 w-4 text-red-600"
                      />
                    </td>
                    <td className="py-3 px-4 border-b">
                      <input
                        type="radio"
                        name={`attendance-${student.id}`}
                        checked={attendanceData[student.id] === 'late'}
                        onChange={() => handleStatusChange(student.id, 'late')}
                        className="form-radio h-4 w-4 text-yellow-600"
                      />
                    </td>
                    <td className="py-3 px-4 border-b">
                      <input
                        type="radio"
                        name={`attendance-${student.id}`}
                        checked={attendanceData[student.id] === 'excused'}
                        onChange={() => handleStatusChange(student.id, 'excused')}
                        className="form-radio h-4 w-4 text-green-600"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        <div className="flex justify-end mt-6">
          <button
            type="submit"
            disabled={submitting}
            className={`px-4 py-2 rounded ${
              submitting
                ? 'bg-gray-300 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {submitting ? 'Saving...' : 'Save Attendance'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AttendanceForm;