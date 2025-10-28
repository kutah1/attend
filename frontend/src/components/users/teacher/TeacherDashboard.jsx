import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import useAuthStore from '../../../stores/authStore';
import { useStudents, useAttendance } from '../../../hooks/useDexie';
import { syncService } from '../../../services/syncService';
import { db } from '../../../db'; // Import db for direct Dexie operations
import { format } from 'date-fns';

import { Button } from '../../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/Card';
import AttendanceToolbar from './AttendanceToolbar';
import AttendanceList from './AttendanceList';
import ProfileModal from '../../shared/ProfileModal';

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const { user, logout: authLogout } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(true); // Track if changes are saved
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // User-specific data from the auth store
  const schoolId = user?.profile?.school_id;
  const classId = user?.profile?.class_id; // Assuming class_id is part of teacher profile
  const teacherCode = user?.profile?.teacher_code;

  // Data hooks
  const students = useStudents(schoolId, classId) || [];
  const attendanceRecords = useAttendance(schoolId, format(selectedDate, 'yyyy-MM-dd')) || [];

  // Effect to trigger sync on component mount
  useEffect(() => {
    if (schoolId) {
      syncService.syncAll(schoolId);
    }
  }, [schoolId]);

  const handleLogout = () => {
    authLogout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const handleMarkAttendance = async (studentCode, status) => {
    setIsSaved(false); // Mark as unsaved
    const timestamp = new Date().toISOString();
    const existingRecord = attendanceRecords.find(r => r.student_code === studentCode);

    await db.attendance.put({
      id: existingRecord?.id || crypto.randomUUID(),
      school_id: schoolId,
      class_id: classId,
      student_code: studentCode,
      teacher_code: teacherCode,
      date: format(selectedDate, 'yyyy-MM-dd'),
      status: status,
      notes: existingRecord?.notes || '',
      local_updated_at: timestamp,
      server_updated_at: null,
      is_deleted: false,
      conflict_version: (existingRecord?.conflict_version || 0) + 1,
    });
    toast.success(`Attendance marked as ${status} for ${studentCode}`);
  };

  const handleMarkAllPresent = async () => {
    setIsSaving(true);
    setIsSaved(false);
    const timestamp = new Date().toISOString();
    const bulkAttendance = students.map(student => {
      const existingRecord = attendanceRecords.find(r => r.student_code === student.student_code);
      return {
        id: existingRecord?.id || crypto.randomUUID(),
        school_id: schoolId,
        class_id: classId,
        student_code: student.student_code,
        teacher_code: teacherCode,
        date: format(selectedDate, 'yyyy-MM-dd'),
        status: 'present',
        notes: existingRecord?.notes || '',
        local_updated_at: timestamp,
        server_updated_at: null,
        is_deleted: false,
        conflict_version: (existingRecord?.conflict_version || 0) + 1,
      };
    });
    await db.attendance.bulkPut(bulkAttendance);
    setIsSaving(false);
    setIsSaved(false);
    toast.success('All students marked present.');
  };

  const handleMarkAllAbsent = async () => {
    setIsSaving(true);
    setIsSaved(false);
    const timestamp = new Date().toISOString();
    const bulkAttendance = students.map(student => {
      const existingRecord = attendanceRecords.find(r => r.student_code === student.student_code);
      return {
        id: existingRecord?.id || crypto.randomUUID(),
        school_id: schoolId,
        class_id: classId,
        student_code: student.student_code,
        teacher_code: teacherCode,
        date: format(selectedDate, 'yyyy-MM-dd'),
        status: 'absent',
        notes: existingRecord?.notes || '',
        local_updated_at: timestamp,
        server_updated_at: null,
        is_deleted: false,
        conflict_version: (existingRecord?.conflict_version || 0) + 1,
      };
    });
    await db.attendance.bulkPut(bulkAttendance);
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b shadow-sm sticky top-0 z-10">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-xl font-bold">Teacher Dashboard</h1>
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
          students={students}
          attendanceRecords={attendanceRecords}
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