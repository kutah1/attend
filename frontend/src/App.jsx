import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import Login from './components/Authentication/Login';
import Signup from './components/Authentication/Signup';
import Onboarding from './components/Authentication/Onboarding';
import Headteacher from './components/users/headteacher/Headteacher.jsx';
import Teacher from './components/users/teacher/Teacher.jsx';
import NetworkStatus from './components/shared/NetworkStatus';
import { ProtectedRoute, PublicRoute } from './components/Authentication/ProtectedRoute';
import { checkDatabaseState, cleanExpiredRecords } from './utils/dbChecker';

const App = () => {
  const [dbState, setDbState] = useState('checking');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Check database state
        const state = await checkDatabaseState();
        setDbState(state);

        // Clean expired records
        await cleanExpiredRecords();
      } catch (error) {
        console.error('Error initializing app:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeApp();
  }, []);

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
      <Routes>
        {/* Public Routes */}
        <Route 
          path="/" 
          element={
            dbState === 'empty' ? (
              <Navigate to="/onboarding" replace />
            ) : (
              <Navigate to="/login" replace />
            )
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
          path="/signup"
          element={
            <PublicRoute>
              <Signup />
            </PublicRoute>
          }
        />        {/* Protected Routes */}
        <Route 
          path="/headteacher/*" 
          element={
            <ProtectedRoute allowedRoles={['headteacher']}>
              <Headteacher />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/teacher/*" 
          element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <Teacher />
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
