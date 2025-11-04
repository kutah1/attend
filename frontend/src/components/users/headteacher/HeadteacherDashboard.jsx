import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import useAuthStore from '../../../stores/authStore';
import useZustandDb from '../../../Z_db'; // Import the new store
import { useStudents, useTeachers, useClasses } from '../../../hooks/useDexie';
import { syncService } from '../../../services/syncService';

import { Button } from '../../ui/Button';
import * as Tabs from '@radix-ui/react-tabs';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { MenuIcon } from 'lucide-react';
import ApprovalTab from './ApprovalTab';
import StudentTab from './StudentTab';
import TeacherTab from './TeacherTab';
import ReportTab from './ReportTab';
import ClassTab from './ClassTab';
import CsvImportsTab from './CsvImportsTab';
import ProfileModal from '../../shared/ProfileModal';

const HeadteacherDashboard = () => {
  const navigate = useNavigate();
  const { user, logout: authLogout, schoolId } = useAuthStore();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('approvals'); // State for active tab

  // Subscribe to all Dexie tables via Zustand
  useEffect(() => {
    const unsubscribe = useZustandDb.getState().subscribeToAll();
    // Unsubscribe on component unmount
    return () => unsubscribe();
  }, []);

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

  const tabs = [
    { value: 'students', label: 'Students' },
    { value: 'teachers', label: 'Teachers' },
    { value: 'classes', label: 'Classes' },
    { value: 'reports', label: 'Reports' },
    { value: 'approvals', label: 'Approvals' },
    { value: 'csv_imports', label: 'CSV Imports' },
  ];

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
        <Tabs.Root value={activeTab} onValueChange={setActiveTab}>
          {/* Desktop Tabs */}
          <Tabs.List className="hidden sm:flex border-b">
            {tabs.map((tab) => (
              <Tabs.Trigger key={tab.value} value={tab.value} className="px-4 py-2 data-[state=active]:border-b-2 data-[state=active]:border-slate-900">
                {tab.label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          {/* Mobile Hamburger Menu */}
          <div className="sm:hidden flex justify-end mb-4">
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button variant="outline" size="icon">
                  <MenuIcon className="h-4 w-4" />
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Content className="bg-white border rounded-md shadow-lg p-1 z-50">
                {tabs.map((tab) => (
                  <DropdownMenu.Item key={tab.value} onSelect={() => setActiveTab(tab.value)} className="px-4 py-2 hover:bg-gray-100 cursor-pointer rounded-md">
                    {tab.label}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Root>
          </div>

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
          <Tabs.Content value="csv_imports" className="py-4">
            <CsvImportsTab />
          </Tabs.Content>
        </Tabs.Root>
      </main>

      <ProfileModal open={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} />
    </div>
  );
};

export default HeadteacherDashboard;
