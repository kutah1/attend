import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import useAuthStore from '../../../stores/authStore';
import { syncService } from '../../../services/syncService';
import { db } from '../../../db'; // Import db for direct Dexie operations
import { format } from 'date-fns';
import { supabase } from '../../../utils/supabaseClient'; // Import supabase

import { Button } from '../../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/Card';
import AttendanceToolbar from './AttendanceToolbar';
import AttendanceList from './AttendanceList';
import ProfileModal from '../../shared/ProfileModal';
import { Loader2 } from 'lucide-react'; // For loading spinner

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const { user, logout: authLogout } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(true); // Track if changes are saved
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [cloudAttendanceRecords, setCloudAttendanceRecords] = useState([]);
  const [loadingAttendance, setLoadingAttendance] = useState(true);
  const [teacherName, setTeacherName] = useState('');

  // User-specific data from the auth store
  const schoolId = user?.profile?.school_id;
  const classId = user?.profile?.class_id; // Assuming class_id is part of teacher profile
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
    if (schoolId) {
      syncService.syncAll(schoolId);
    }
  }, [schoolId]);

  // Effect to fetch cloud attendance records and merge PII
  useEffect(() => {
    const fetchAttendance = async () => {
      if (!schoolId || !classId) {
        setLoadingAttendance(false); // Ensure loading is false if no data to fetch
        return;
      }
      setLoadingAttendance(true);
      try {
        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        const { data: cloudRecords, error } = await supabase
          .from('attendance')
          .select('id, student_code, status, notes, local_updated_at, updated_at, conflict_version')
          .eq('school_id', schoolId)
          .eq('class_id', classId)
          .eq('date', formattedDate);

        if (error) throw error;

        // Fetch all students for the class to ensure all are displayed, even if no attendance record exists
        const { data: classStudents, error: studentsError } = await supabase
          .from('students_cloud')
          .select('id, student_code')
          .eq('school_id', schoolId)
          .eq('class_id', classId);
        if (studentsError) throw studentsError;

        const mergedAttendance = await Promise.all(classStudents.map(async (student) => {
          const localStudentPII = await db.students_local.where('student_code').equals(student.student_code).first();
          const attendanceRecord = cloudRecords.find(rec => rec.student_code === student.student_code);

          return {
            student_id: student.id,
            student_code: student.student_code,
            first_name: localStudentPII?.first_name || 'N/A',
            last_name: localStudentPII?.last_name || 'N/A',
            status: attendanceRecord?.status || 'unmarked', // Default status
            notes: attendanceRecord?.notes || '',
            attendance_id: attendanceRecord?.id || null,
            local_updated_at: attendanceRecord?.local_updated_at || null,
            updated_at: attendanceRecord?.updated_at || null,
            conflict_version: attendanceRecord?.conflict_version || 0,
          };
        }));
        setCloudAttendanceRecords(mergedAttendance);
      } catch (err) {
        toast.error(`Failed to fetch attendance: ${err.message}`);
        console.error('Error fetching attendance:', err);
      } finally {
        setLoadingAttendance(false);
      }
    };

    fetchAttendance();
  }, [schoolId, classId, selectedDate]);

  const handleLogout = () => {
    authLogout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const handleMarkAttendance = async (studentCode, status) => {
    setIsSaved(false); // Mark as unsaved
    const timestamp = new Date().toISOString();
    const existingRecord = cloudAttendanceRecords.find(r => r.student_code === studentCode);

    // Update local Dexie DB
    await db.attendance.put({
      id: existingRecord?.attendance_id || crypto.randomUUID(),
      school_id: schoolId,
      class_id: classId,
      student_code: studentCode,
      teacher_code: teacherCode,
      date: format(selectedDate, 'yyyy-MM-dd'),
      status: status,
      notes: existingRecord?.notes || '',
      local_updated_at: timestamp,
      updated_at: null, // Will be set by Supabase on sync
      is_deleted: false,
      conflict_version: (existingRecord?.conflict_version || 0) + 1,
      needs_sync: 1, // Mark for sync
    });

    // Optimistically update UI
    setCloudAttendanceRecords(prevRecords => prevRecords.map(rec =>
      rec.student_code === studentCode ? { ...rec, status: status, local_updated_at: timestamp, conflict_version: rec.conflict_version + 1 } : rec
    ));

    toast.success(`Attendance marked as ${status} for ${studentCode}`);
  };

  const handleMarkAllPresent = async () => {
    setIsSaving(true);
    setIsSaved(false);
    const timestamp = new Date().toISOString();

    const bulkAttendanceUpdates = await Promise.all(cloudAttendanceRecords.map(async (record) => {
      const existingRecord = await db.attendance.where({ school_id: schoolId, date: format(selectedDate, 'yyyy-MM-dd'), student_code: record.student_code }).first();
      return {
        id: existingRecord?.id || crypto.randomUUID(),
        school_id: schoolId,
        class_id: classId,
        student_code: record.student_code,
        teacher_code: teacherCode,
        date: format(selectedDate, 'yyyy-MM-dd'),
        status: 'present',
        notes: existingRecord?.notes || '',
        local_updated_at: timestamp,
        updated_at: null,
        is_deleted: false,
        conflict_version: (existingRecord?.conflict_version || 0) + 1,
        needs_sync: 1,
      };
    }));

    await db.attendance.bulkPut(bulkAttendanceUpdates);

    // Optimistically update UI
    setCloudAttendanceRecords(prevRecords => prevRecords.map(rec =>
      ({ ...rec, status: 'present', local_updated_at: timestamp, conflict_version: rec.conflict_version + 1 })
    ));

    setIsSaving(false);
    setIsSaved(false);
    toast.success('All students marked present.');
  };

  const handleMarkAllAbsent = async () => {
    setIsSaving(true);
    setIsSaved(false);
    const timestamp = new Date().toISOString();

    const bulkAttendanceUpdates = await Promise.all(cloudAttendanceRecords.map(async (record) => {
      const existingRecord = await db.attendance.where({ school_id: schoolId, date: format(selectedDate, 'yyyy-MM-dd'), student_code: record.student_code }).first();
      return {
        id: existingRecord?.id || crypto.randomUUID(),
        school_id: schoolId,
        class_id: classId,
        student_code: record.student_code,
        teacher_code: teacherCode,
        date: format(selectedDate, 'yyyy-MM-dd'),
        status: 'absent',
        notes: existingRecord?.notes || '',
        local_updated_at: timestamp,
        updated_at: null,
        is_deleted: false,
        conflict_version: (existingRecord?.conflict_version || 0) + 1,
        needs_sync: 1,
      };
    }));

    await db.attendance.bulkPut(bulkAttendanceUpdates);

    // Optimistically update UI
    setCloudAttendanceRecords(prevRecords => prevRecords.map(rec =>
      ({ ...rec, status: 'absent', local_updated_at: timestamp, conflict_version: rec.conflict_version + 1 })
    ));

    setIsSaving(false);
    setIsSaved(false);
    toast.success('All students marked absent.');
  };

  const handleSaveAttendance = async () => {
    setIsSaving(true);
    try {
      // All changes are already saved to Dexie by handleMarkAttendance
      // This button primarily triggers a sync and marks local records as synced
      await db.attendance
        .where({ school_id: schoolId, date: format(selectedDate, 'yyyy-MM-dd') })
        .modify({ needs_sync: 1 }); // Mark all records for this date/school as needing sync
      
      syncService.syncAll(schoolId); // Trigger an immediate sync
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
          attendanceRecords={cloudAttendanceRecords}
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