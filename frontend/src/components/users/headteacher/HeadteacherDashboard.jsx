import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import useAuthStore from '../../../stores/authStore';
import { useStudents, useTeachers, useClasses } from '../../../hooks/useDexie';
import { syncService } from '../../../services/syncService';

import { Button } from '../../ui/Button';
import * as Tabs from '@radix-ui/react-tabs';
import ApprovalTab from './ApprovalTab';
import StudentTab from './StudentTab';
import TeacherTab from './TeacherTab';
import ReportTab from './ReportTab';
import DocumentsTab from './DocumentsTab';
import ClassTab from './ClassTab';
import ProfileModal from '../../shared/ProfileModal';

const HeadteacherDashboard = () => {
  const navigate = useNavigate();
  const { user, logout: authLogout, schoolId } = useAuthStore();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // Data hooks
  const students = useStudents(schoolId) || [];
  const teachers = useTeachers(schoolId) || [];
  const classes = useClasses(schoolId) || [];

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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b shadow-sm sticky top-0 z-10">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-xl font-bold">Headteacher Dashboard</h1>
            <div className="flex items-center space-x-2">
              <Button onClick={() => setIsProfileModalOpen(true)} variant="outline" size="sm">Profile</Button>
              <Button onClick={handleLogout} variant="outline">Logout</Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto p-4">
        <Tabs.Root defaultValue="approvals">
          <Tabs.List className="flex border-b">
            <Tabs.Trigger value="students" className="px-4 py-2 data-[state=active]:border-b-2 data-[state=active]:border-slate-900">Students</Tabs.Trigger>
            <Tabs.Trigger value="teachers" className="px-4 py-2 data-[state=active]:border-b-2 data-[state=active]:border-slate-900">Teachers</Tabs.Trigger>
            <Tabs.Trigger value="classes" className="px-4 py-2 data-[state=active]:border-b-2 data-[state=active]:border-slate-900">Classes</Tabs.Trigger>
            <Tabs.Trigger value="reports" className="px-4 py-2 data-[state=active]:border-b-2 data-[state=active]:border-slate-900">Reports</Tabs.Trigger>
            <Tabs.Trigger value="approvals" className="px-4 py-2 data-[state=active]:border-b-2 data-[state=active]:border-slate-900">Approvals</Tabs.Trigger>
            <Tabs.Trigger value="documents" className="px-4 py-2 data-[state=active]:border-b-2 data-[state=active]:border-slate-900">Documents</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="students" className="py-4">
            <StudentTab />
          </Tabs.Content>
          <Tabs.Content value="teachers" className="py-4">
            <TeacherTab />
          </Tabs.Content>
          <Tabs.Content value="classes" className="py-4">
            <ClassTab />
          </Tabs.Content>
          <Tabs.Content value="reports" className="py-4">
            <ReportTab />
          </Tabs.Content>
          <Tabs.Content value="approvals" className="py-4">
            <ApprovalTab classes={classes} />
          </Tabs.Content>
          <Tabs.Content value="documents" className="py-4">
            <DocumentsTab />
          </Tabs.Content>
        </Tabs.Root>
      </main>

      <ProfileModal open={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} />
    </div>
  );
};

export default HeadteacherDashboard;
