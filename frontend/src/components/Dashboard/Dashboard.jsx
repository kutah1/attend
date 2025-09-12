import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Dashboard Component - Redirects users to their role-specific dashboards
 */
const Dashboard = () => {
    const { user, isAuthenticated } = useAuth();

    // Redirect to login if not authenticated
    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    // Redirect based on user role
    if (user?.role === 'headteacher') {
        return <Navigate to="/headteacher" replace />;
    } else if (user?.role === 'teacher') {
        return <Navigate to="/teacher" replace />;
    }

    // Fallback for unknown roles
    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
            <div className="text-center">
                <h1 className="text-2xl font-bold text-gray-900 mb-4">Welcome to Attendance Management</h1>
                <p className="text-gray-600">Redirecting to your dashboard...</p>
            </div>
        </div>
    );


};

export default Dashboard;
