import React from 'react'
import {
  BrowserRouter, Route, Routes, Navigate
} from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { VersionControlProvider } from './contexts/VersionControlContext'

import HomePage from './components/HomePage/HomePage'
import Login from './components/Login'
import Dashboard from './components/Dashboard/Dashboard'
import Attendance from './components/teacher/Attendance'
import Reports from './components/Reports/Reports'
import Student from './components/student/Student'
import ProtectedRoute from './components/Auth/ProtectedRoute'
import TeacherDashboard from './pages/TeacherDashboard'
import HeadteacherDashboard from './pages/HeadteacherDashboard'
import PrivacyManager from './components/privacy/PrivacyManager'

const App = () => {
  return (
    <AuthProvider>
      <VersionControlProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/home" element={
            <ProtectedRoute>
              <HomePage />
            </ProtectedRoute>
          } />
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />
          
          {/* Role-specific dashboards */}
          <Route path="/teacher" element={
            <ProtectedRoute>
              <TeacherDashboard />
            </ProtectedRoute>
          } />
          <Route path="/headteacher" element={
            <ProtectedRoute>
              <HeadteacherDashboard />
            </ProtectedRoute>
          } />
          
          <Route path="/attendance" element={
            <ProtectedRoute>
              <Attendance />
            </ProtectedRoute>
          } />
          <Route path="/reports" element={
            <ProtectedRoute>
              <Reports />
            </ProtectedRoute>
          } />
          <Route path="/students" element={
            <ProtectedRoute>
              <Student />
            </ProtectedRoute>
          } />
          <Route path="/privacy" element={
            <ProtectedRoute>
              <PrivacyManager />
            </ProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
      </VersionControlProvider>
    </AuthProvider>
  )
}

export default App



