import React, { createContext, useContext, useState, useEffect } from 'react';
import { enhancedApi } from '../api/enhancedApi';

const AuthContext = createContext();

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    // Check for stored user on initialization
    const storedUser = localStorage.getItem('user');
    return storedUser ? JSON.parse(storedUser) : null;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize API on mount
  useEffect(() => {
    const initializeApi = async () => {
      try {
        await enhancedApi.initialize({
          schoolId: user?.schoolId || 'default-school',
          passphrase: 'default-secure-passphrase',
          migrateFromInMemory: !localStorage.getItem('api_initialized')
        });
        
        // Mark as initialized
        localStorage.setItem('api_initialized', 'true');
        setIsInitialized(true);
        
        // Start health checking for backend
        enhancedApi.startHealthChecking();
        
      } catch (error) {
        console.error('Failed to initialize API:', error);
        setIsInitialized(true); // Still set to true to allow app to function
      }
    };

    initializeApi();
  }, [user?.schoolId]);

  const login = async ({ email, password }) => {
    setIsLoading(true);
    try {
      const result = await enhancedApi.login(email, password);
      
      let userData;
      if (result.success) {
        userData = result.user;
      } else {
        userData = result; // Legacy format
      }
      
      // Ensure user has required fields
      userData = {
        ...userData,
        schoolId: userData.schoolId || 'default-school',
        token: result.token || null
      };
      
      setUser(userData);
      
      // Persist user to localStorage
      localStorage.setItem('user', JSON.stringify(userData));
      
      // Update backend API auth
      if (enhancedApi.backendApi && userData.token) {
        enhancedApi.backendApi.setAuth(userData.token, userData.schoolId);
      }
      
      return { success: true, user: userData };
    } catch (error) {
      return { success: false, error: error.message || 'Login failed' };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await enhancedApi.logout();
    } catch (error) {
      console.warn('Logout API call failed:', error);
    }
    
    setUser(null);
    localStorage.removeItem('user');
    
    // Clear backend API auth
    if (enhancedApi.backendApi) {
      enhancedApi.backendApi.clearAuth();
    }
  };

  const isAuthenticated = !!user;
  const isHeadteacher = user?.role === 'headteacher';
  const isTeacher = user?.role === 'teacher';

  return (
    <AuthContext.Provider value={{
      user,
      login,
      logout,
      isAuthenticated,
      isHeadteacher,
      isTeacher,
      isLoading,
      isInitialized,
      isBackendAvailable: enhancedApi.isBackendAvailable()
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export { useAuth, AuthProvider };