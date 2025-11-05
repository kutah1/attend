import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import useAuthStore from '../../../stores/authStore';
import useAttendanceStore from '../../../stores/attendanceStore';
import useClassStore from '../../../stores/classStore';
import useStudentStore from '../../../stores/studentStore';
import { syncAttendanceForTeacher as syncAttendance } from '../../../services/attendanceSyncService';
import { db } from '../../../db'; // Import db for direct Dexie operations
import { format } from 'date-fns';
import { incrementAttendanceRecordsMarked } from '../../../utils/usageCounterHelpers';

import { Button } from '../../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/Card';
import AttendanceToolbar from './AttendanceToolbar';
import AttendanceList from './AttendanceList';
import ProfileModal from '../../shared/ProfileModal';
import { Loader2 } from 'lucide-react'; // For loading spinner

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const { user, logout: authLogout } = useAuthStore();
  const { attendanceRecords } = useAttendanceStore();
  const { classes } = useClassStore();
  const { students } = useStudentStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(true); // Track if changes are saved
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [transformedAttendance, setTransformedAttendance] = useState([]);
  const [loadingAttendance, setLoadingAttendance] = useState(true);
  const [teacherName, setTeacherName] = useState('');

  // User-specific data from the auth store
  const schoolId = user?.profile?.school_id;
  const teacherId = user?.profile?.id;
  const teacherCode = user?.profile?.teacher_code;

  // Effect to fetch teacher's name from local DB
  useEffect(() => {
    const fetchTeacherName = async () => {
      if (teacherCode) {
        const localTeacher = await db.teachers_local.where('teacher_code').equals(teacherCode).first();
        if (localTeacher) {
          setTeacherName(`${localTeacher.first_name || ''} ${localTeacher.last_name || ''}`.trim());
        }
      }
    };
    fetchTeacherName();
  }, [teacherCode]);

  // Effect to trigger sync on component mount
  useEffect(() => {
    if (teacherId) {
      const cleanup = syncAttendance(teacherId);
      return cleanup;
    }
  }, [teacherId]);

  // Effect to transform attendance records
  useEffect(() => {
    const transformRecords = async () => {
      setLoadingAttendance(true);
      const recordsOnDate = attendanceRecords.filter(r => r.date === format(selectedDate, 'yyyy-MM-dd'));

      const transformed = await Promise.all(students.map(async (student) => {
        const attendanceRecord = recordsOnDate.find(r => r.student_id === student.id);
        const studentPII = await db.students_local.where('student_code').equals(student.student_code).first();
        const className = classes.find(c => c.id === student.class_id)?.name || 'N/A';

        return {
          ...student,
          student_id: student.id,
          first_name: studentPII?.first_name || 'N/A',
          last_name: studentPII?.last_name || 'N/A',
          className,
          status: attendanceRecord?.status || 'unmarked',
          notes: attendanceRecord?.notes || '',
          attendance_id: attendanceRecord?.id || null,
        };
      }));

      setTransformedAttendance(transformed);
      setLoadingAttendance(false);
    };

    transformRecords();
  }, [attendanceRecords, students, classes, selectedDate]);

  const handleLogout = () => {
    authLogout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const handleMarkAttendance = async (studentId, status) => {
    setIsSaved(false); // Mark as unsaved
    const timestamp = new Date().toISOString();
    const existingRecord = attendanceRecords.find(r => r.student_id === studentId && r.date === format(selectedDate, 'yyyy-MM-dd'));

    // Find the class_id for the student
    const studentClassId = students.find(s => s.id === studentId)?.class_id;

    // Update local Dexie DB
    await db.attendance.put({
      id: existingRecord?.id || crypto.randomUUID(),
      school_id: schoolId,
      class_id: studentClassId,
      student_id: studentId,
      teacher_id: teacherId,
      date: format(selectedDate, 'yyyy-MM-dd'),
      status: status,
      notes: existingRecord?.notes || '',
      local_updated_at: timestamp,
      server_updated_at: null, // Will be set by Supabase on sync
      is_deleted: false,
      conflict_version: (existingRecord?.conflict_version || 0) + 1,
      needs_sync: 1, // Mark for sync
    });

    // Optimistically update UI
    setTransformedAttendance(prevRecords => prevRecords.map(rec =>
      rec.student_id === studentId ? { ...rec, status: status } : rec
    ));

    toast.success(`Attendance marked as ${status} for ${studentId}`);
    if (schoolId) {
      incrementAttendanceRecordsMarked(schoolId);
    }
  };

  const handleMarkAllPresent = async () => {
    setIsSaving(true);
    setIsSaved(false);
    const timestamp = new Date().toISOString();

    const bulkAttendanceUpdates = await Promise.all(transformedAttendance.map(async (record) => {
      const existingRecord = attendanceRecords.find(r => r.student_id === record.student_id && r.date === format(selectedDate, 'yyyy-MM-dd'));
      return {
        id: existingRecord?.id || crypto.randomUUID(),
        school_id: schoolId,
        class_id: record.class_id,
        student_id: record.student_id,
        teacher_id: teacherId,
        date: format(selectedDate, 'yyyy-MM-dd'),
        status: 'present',
        notes: existingRecord?.notes || '',
        local_updated_at: timestamp,
        server_updated_at: null,
        is_deleted: false,
        conflict_version: (existingRecord?.conflict_version || 0) + 1,
        needs_sync: 1,
      };
    }));

    await db.attendance.bulkPut(bulkAttendanceUpdates);

    // Optimistically update UI
    setTransformedAttendance(prevRecords => prevRecords.map(rec =>
      ({ ...rec, status: 'present' })
    ));

    setIsSaving(false);
    setIsSaved(false);
    toast.success('All students marked present.');
    if (schoolId) {
      incrementAttendanceRecordsMarked(schoolId, transformedAttendance.length);
    }
  };

  const handleMarkAllAbsent = async () => {
    setIsSaving(true);
    setIsSaved(false);
    const timestamp = new Date().toISOString();

    const bulkAttendanceUpdates = await Promise.all(transformedAttendance.map(async (record) => {
      const existingRecord = attendanceRecords.find(r => r.student_id === record.student_id && r.date === format(selectedDate, 'yyyy-MM-dd'));
      return {
        id: existingRecord?.id || crypto.randomUUID(),
        school_id: schoolId,
        class_id: record.class_id,
        student_id: record.student_id,
        teacher_id: teacherId,
        date: format(selectedDate, 'yyyy-MM-dd'),
        status: 'absent',
        notes: existingRecord?.notes || '',
        local_updated_at: timestamp,
        server_updated_at: null,
        is_deleted: false,
        conflict_version: (existingRecord?.conflict_version || 0) + 1,
        needs_sync: 1,
      };
    }));

    await db.attendance.bulkPut(bulkAttendanceUpdates);

    // Optimistically update UI
    setTransformedAttendance(prevRecords => prevRecords.map(rec =>
      ({ ...rec, status: 'absent' })
    ));

    setIsSaving(false);
    setIsSaved(false);
    toast.success('All students marked absent.');
    if (schoolId) {
      incrementAttendanceRecordsMarked(schoolId, transformedAttendance.length);
    }
  };

  const handleSaveAttendance = async () => {
    setIsSaving(true);
    try {
      // All changes are already saved to Dexie by handleMarkAttendance
      // This button primarily triggers a sync and marks local records as synced
      await db.attendance
        .where({ school_id: schoolId, teacher_id: teacherId, date: format(selectedDate, 'yyyy-MM-dd') })
        .modify({ needs_sync: 1 }); // Mark all records for this date/school/teacher as needing sync
      
      // syncService.syncAll(schoolId); // Trigger an immediate sync - assuming syncAll handles attendance
      setIsSaved(true);
      toast.success('Attendance saved and queued for sync.');
    } catch (error) {
      console.error('Failed to save attendance:', error);
      toast.error('Failed to save attendance.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddNote = (studentId, currentNote) => {
    // Placeholder for a future dialog to add/edit notes
    toast.info(`Add note for student ${studentId}. Current: ${currentNote}`);
  };

  if (loadingAttendance) {
    return (
      <div className="flex justify-center items-center h-32">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b shadow-sm sticky top-0 z-10">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-xl font-bold">Teacher Dashboard {teacherName && `(${teacherName})`}</h1>
            <div className="flex items-center space-x-2">
              <Button onClick={() => setIsProfileModalOpen(true)} variant="outline" size="sm">Profile</Button>
              <Button onClick={handleLogout} variant="outline">Logout</Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto p-4">
        <AttendanceToolbar
          selectedDate={selectedDate}
          onDateChange={setSelectedDate} // Placeholder for actual date picker
          onMarkAllPresent={handleMarkAllPresent}
          onMarkAllAbsent={handleMarkAllAbsent}
          onSaveAttendance={handleSaveAttendance}
          isSaving={isSaving}
          isSaved={isSaved}
        />
        <AttendanceList
          attendanceRecords={transformedAttendance}
          onMarkAttendance={handleMarkAttendance}
          onAddNote={handleAddNote}
          isProcessing={isSaving}
        />
      </main>

      <ProfileModal open={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} />
    </div>
  );
};

export default TeacherDashboard;