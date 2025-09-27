import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ToastContainer } from 'react-toastify';
import { ThemeProvider } from 'next-themes';
import { useAuthStore } from './store/authStore';

// Import components
import ProtectedRoute from './components/ProtectedRoute';
import OfflineBanner from './components/ui/OfflineBanner';

// Development tools (only included in dev environment)
const isDev = import.meta.env.DEV;
const BackendConnectionTest = isDev 
  ? React.lazy(() => import('./components/dev/BackendConnectionTest'))
  : null;

// Import pages
import LoginPage from './pages/LoginPage';
import HeadteacherDashboard from './pages/HeadteacherDashboard';
import TeacherDashboard from './pages/TeacherDashboard';

const App = () => {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <div className="min-h-screen bg-background flex flex-col dark-mode-transition">
        {/* Offline status banner */}
        <OfflineBanner />
        
        <div className="flex-grow">
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Routes - No strict role enforcement, just redirect to correct dashboard */}
          <Route 
            path="/headteacher" 
            element={
              <ProtectedRoute requiredRole="headteacher">
                <HeadteacherDashboard />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/teacher" 
            element={
              <ProtectedRoute requiredRole="teacher">
                <TeacherDashboard />
              </ProtectedRoute>
            } 
          />

          {/* Smart Redirect Routes */}
          <Route path="/dashboard" element={<DashboardRedirect />} />
          <Route path="/" element={<DashboardRedirect />} />
          
          {/* Catch all - redirect to dashboard */}
          <Route path="*" element={<DashboardRedirect />} />
        </Routes>

        {/* Toast Notifications - Sonner (legacy) */}
        <Toaster 
          position="top-right" 
          richColors 
          closeButton
          toastOptions={{
            duration: 4000,
            style: {
              background: 'white',
              border: '1px solid #e5e7eb',
              color: '#374151',
            },
          }}
        />
        
        {/* React-Toastify for new notifications */}
        <ToastContainer 
          position="bottom-right"
          autoClose={5000}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
        />
        
        {/* Development tools */}
        {isDev && (
          <React.Suspense fallback={<div />}>
            <BackendConnectionTest />
          </React.Suspense>
        )}
      </div>
    </div>
    </ThemeProvider>
  );
};

// Smart redirect component that always takes users to their correct dashboard
const DashboardRedirect = () => {
  const { isAuthenticated, user, _hasHydrated } = useAuthStore();

  // Wait for store to hydrate
  if (!_hasHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // If not authenticated, go to login
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  // Always redirect to the correct dashboard based on user role
  const dashboardRoute = user.role === 'headteacher' ? '/headteacher' : '/teacher';
  return <Navigate to={dashboardRoute} replace />;
};

export default App;