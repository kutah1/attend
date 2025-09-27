import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { CalendarIcon, CheckCircle, XCircle, Clock, Save, Download } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import attendanceService from '../../services/attendanceService';
import studentService from '../../services/studentService';
import { useAuthStore } from '../../store/authStore';
import { toast } from 'sonner';

const AttendanceMarking = ({ classId }) => {
  const [students, setStudents] = useState([]);
  const [attendanceDate, setAttendanceDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [existingAttendance, setExistingAttendance] = useState({});
  const { user } = useAuthStore();

  useEffect(() => {
    if (classId) {
      fetchStudentsAndAttendance();
    }
  }, [classId, attendanceDate]);

  const fetchStudentsAndAttendance = async () => {
    setIsLoading(true);
    try {
      // Fetch students in the class
      const studentsData = await studentService.getStudentsByClass(classId);
      setStudents(studentsData);
      
      // Fetch existing attendance records for the date
      const attendanceData = await attendanceService.getClassAttendance(classId, attendanceDate);
      
      // Convert attendance data to a lookup object by student code
      const attendanceLookup = {};
      attendanceData.forEach(record => {
        attendanceLookup[record.student_code] = record.status;
      });
      setExistingAttendance(attendanceLookup);
      
      // Initialize attendance records with existing data or 'present' as default
      const newRecords = {};
      studentsData.forEach(student => {
        newRecords[student.student_code] = attendanceLookup[student.student_code] || 'present';
      });
      setAttendanceRecords(newRecords);
    } catch (error) {
      toast.error('Failed to load students or attendance data');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAttendanceChange = (studentCode, status) => {
    setAttendanceRecords(prev => ({
      ...prev,
      [studentCode]: status
    }));
  };

  const handleDateChange = (e) => {
    setAttendanceDate(e.target.value);
  };

  const saveAttendance = async () => {
    if (!user?.teacher_code) {
      toast.error('Teacher code not found. Please log in again.');
      return;
    }

    setIsSaving(true);
    try {
      // Prepare attendance records in the format expected by the API
      const records = Object.keys(attendanceRecords).map(studentCode => ({
        student_code: studentCode,
        status: attendanceRecords[studentCode]
      }));

      // Submit attendance records
      await attendanceService.markBulkAttendance(
        records,
        user.teacher_code,
        attendanceDate,
        user.school_id,
        classId
      );
      
      toast.success('Attendance saved successfully!');
      
      // Refresh to get the updated records
      fetchStudentsAndAttendance();
    } catch (error) {
      toast.error('Failed to save attendance');
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const exportAttendanceCSV = () => {
    // Create CSV content
    const headers = ['Student Code', 'Student Name', 'Status', 'Date'];
    let csvContent = headers.join(',') + '\n';
    
    students.forEach(student => {
      const row = [
        student.student_code,
        `${student.first_name} ${student.last_name}`,
        attendanceRecords[student.student_code],
        attendanceDate
      ];
      csvContent += row.join(',') + '\n';
    });
    
    // Create and trigger download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `attendance-${classId}-${attendanceDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'present': return 'bg-green-100 text-green-800 border-green-300';
      case 'absent': return 'bg-red-100 text-red-800 border-red-300';
      case 'late': return 'bg-amber-100 text-amber-800 border-amber-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'present': return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'absent': return <XCircle className="h-4 w-4 text-red-600" />;
      case 'late': return <Clock className="h-4 w-4 text-amber-600" />;
      default: return null;
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xl font-bold">Mark Attendance</CardTitle>
          <div className="flex items-center space-x-2">
            <CalendarIcon className="h-4 w-4 text-gray-500" />
            <input
              type="date"
              value={attendanceDate}
              onChange={handleDateChange}
              className="border border-gray-300 rounded-md px-3 py-1 text-sm"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {students.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No students found in this class
              </div>
            ) : (
              <>
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <span className="text-sm text-gray-500">Total Students: {students.length}</span>
                  </div>
                  <div className="flex space-x-2">
                    <Button variant="outline" size="sm" onClick={exportAttendanceCSV}>
                      <Download className="h-4 w-4 mr-2" />
                      Export CSV
                    </Button>
                    <Button onClick={saveAttendance} disabled={isSaving}>
                      <Save className="h-4 w-4 mr-2" />
                      {isSaving ? 'Saving...' : 'Save Attendance'}
                    </Button>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {students.map((student) => (
                    <div
                      key={student.id}
                      className={`border rounded-lg p-4 ${
                        existingAttendance[student.student_code] ? 'border-blue-200 bg-blue-50' : 'border-gray-200'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-medium">{student.first_name} {student.last_name}</h4>
                          <p className="text-xs text-gray-500">Code: {student.student_code}</p>
                        </div>
                        {existingAttendance[student.student_code] && (
                          <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                            Recorded
                          </Badge>
                        )}
                      </div>
                      
                      <div className="flex space-x-2 mt-3">
                        <button
                          type="button"
                          onClick={() => handleAttendanceChange(student.student_code, 'present')}
                          className={`flex items-center justify-center px-3 py-1 rounded-full border text-xs font-medium ${
                            attendanceRecords[student.student_code] === 'present'
                              ? getStatusColor('present')
                              : 'border-gray-300 bg-white hover:bg-gray-50'
                          }`}
                        >
                          <CheckCircle className={`h-3 w-3 mr-1 ${
                            attendanceRecords[student.student_code] === 'present' ? 'text-green-600' : 'text-gray-400'
                          }`} />
                          Present
                        </button>
                        
                        <button
                          type="button"
                          onClick={() => handleAttendanceChange(student.student_code, 'absent')}
                          className={`flex items-center justify-center px-3 py-1 rounded-full border text-xs font-medium ${
                            attendanceRecords[student.student_code] === 'absent'
                              ? getStatusColor('absent')
                              : 'border-gray-300 bg-white hover:bg-gray-50'
                          }`}
                        >
                          <XCircle className={`h-3 w-3 mr-1 ${
                            attendanceRecords[student.student_code] === 'absent' ? 'text-red-600' : 'text-gray-400'
                          }`} />
                          Absent
                        </button>
                        
                        <button
                          type="button"
                          onClick={() => handleAttendanceChange(student.student_code, 'late')}
                          className={`flex items-center justify-center px-3 py-1 rounded-full border text-xs font-medium ${
                            attendanceRecords[student.student_code] === 'late'
                              ? getStatusColor('late')
                              : 'border-gray-300 bg-white hover:bg-gray-50'
                          }`}
                        >
                          <Clock className={`h-3 w-3 mr-1 ${
                            attendanceRecords[student.student_code] === 'late' ? 'text-amber-600' : 'text-gray-400'
                          }`} />
                          Late
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>
      
      <div className="flex justify-end">
        <Button onClick={saveAttendance} disabled={isSaving} size="lg">
          <Save className="h-4 w-4 mr-2" />
          {isSaving ? 'Saving...' : 'Save All Attendance Records'}
        </Button>
      </div>
    </div>
  );
};

export default AttendanceMarking;