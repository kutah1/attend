import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import Login from './components/Authentication/Login';
import Onboarding from './components/Authentication/Onboarding';
import RoleSelection from './components/Authentication/RoleSelection';
import TeacherOnboarding from './components/Authentication/TeacherOnboarding';
import AuthObserver from './components/Authentication/AuthObserver';
import HeadteacherDashboard from './components/users/headteacher/HeadteacherDashboard';
import TeacherDashboard from './components/users/teacher/TeacherDashboard';
import NetworkStatus from './components/shared/NetworkStatus';
import { ProtectedRoute, PublicRoute } from './components/Authentication/ProtectedRoute';
import { checkDatabaseState, cleanExpiredRecords } from './utils/dbChecker';
import { localSyncService } from './services/localSyncService';
import useAuthStore from './stores/authStore';
import { toast } from 'sonner';

const App = () => {
  const [dbState, setDbState] = useState('checking');
  const [isLoading, setIsLoading] = useState(true);
  const { isAuthenticated, schoolId } = useAuthStore();

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Check database state
        const state = await checkDatabaseState();
        setDbState(state);

        // Clean expired records
        await cleanExpiredRecords();
      } catch (error) {
        toast.error('Error initializing app:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeApp();
  }, []);

  useEffect(() => {
    if (isAuthenticated && schoolId) {
      toast.info('User authenticated, initiating local sync...');
      localSyncService.syncAllLocal(schoolId);
    }
  }, [isAuthenticated, schoolId]);

  useEffect(() => {
    if (dbState === 'empty' && isAuthenticated && schoolId) {
      toast.info('Local DB is empty, initiating initial local sync...');
      localSyncService.syncAllLocal(schoolId);
    }
  }, [dbState, isAuthenticated, schoolId]);

  // Show loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-gray-600">Initializing...</p>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Toaster position="top-center" richColors />
      <NetworkStatus />
      <AuthObserver />
      <Routes>
        {/* Public Routes */}
        <Route 
          path="/" 
          element={
            dbState === 'empty' ? (
              <Navigate to="/role-selection" replace />
            ) : (
              <Navigate to="/login" replace />
            )
          } 
        />
        <Route
          path="/role-selection"
          element={
            <PublicRoute>
              <RoleSelection />
            </PublicRoute>
          }
        />
        <Route
          path="/onboarding"
          element={
            <PublicRoute>
              <Onboarding />
            </PublicRoute>
          }
        />
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          path="/teacher-signup"
          element={
            <PublicRoute>
              <TeacherOnboarding />
            </PublicRoute>
          }
        />
        {/* Protected Routes */}
        <Route 
          path="/headteacher/*" 
          element={
            <ProtectedRoute allowedRoles={['headteacher']}>
              <HeadteacherDashboard />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/teacher/*" 
          element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <TeacherDashboard />
            </ProtectedRoute>
          } 
        />

        {/* Catch all route */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
