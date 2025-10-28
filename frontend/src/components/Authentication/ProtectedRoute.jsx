import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../stores/authStore';

export const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, role } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated) {
    // Redirect to login with return url
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    // Redirect to unauthorized page or dashboard based on role
    return <Navigate to={role === 'teacher' ? '/teacher' : '/headteacher'} replace />;
  }

  return children;
};

export const PublicRoute = ({ children }) => {
  const { user, isAuthenticated, role } = useAuthStore();

  // When isAuthenticated is true but user object (and thus role) is not yet set,
  // it implies the auth store is still rehydrating or processing login. 
  // In this state, we should not redirect to prevent race conditions.
  if (isAuthenticated && !user) {
    return null; // or a loading spinner
  }

  if (isAuthenticated) {
    // Redirect to appropriate dashboard based on role
    return <Navigate to={role === 'teacher' ? '/teacher' : '/headteacher'} replace />;
  }

  return children;
};