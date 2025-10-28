import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../stores/authStore';

const AuthObserver = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, role } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated) {
      const defaultDashboard = role === 'headteacher' ? '/headteacher' : '/teacher';
      let redirectTo = defaultDashboard;

      // Only use 'from' path if it's not a public route (like login/onboarding) and exists
      if (location.state?.from?.pathname && 
          location.state.from.pathname !== '/login' && 
          location.state.from.pathname !== '/onboarding' &&
          location.state.from.pathname !== '/role-selection') {
        redirectTo = location.state.from.pathname;
      }
      
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, role, navigate]);

  // This component renders nothing.
  return null;
};

export default AuthObserver;
