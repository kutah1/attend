import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

const ProtectedRoute = ({ children, requiredRole }) => {
  const { isAuthenticated, user, isLoading, _hasHydrated } = useAuthStore();
  const location = useLocation();

  // Wait for store to hydrate from localStorage
  if (!_hasHydrated || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If user is authenticated but accessing wrong role area, redirect to their correct dashboard
  if (requiredRole && user?.role !== requiredRole) {
    const correctDashboard = user.role === 'headteacher' ? '/headteacher' : '/teacher';
    return <Navigate to={correctDashboard} replace />;
  }

  return children;
};

export default ProtectedRoute;