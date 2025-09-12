import React, { createContext, useContext, useEffect, useReducer } from 'react';
import debug from 'debug';
import { enhancedApi } from '../api/enhancedApi';
import useLocalStorage from '../hooks/useLocalStorage';

const log = debug('app:contexts:AuthContext');

const AuthContext = createContext();

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const actionTypes = {
  LOGIN_START: 'LOGIN_START',
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGIN_FAILURE: 'LOGIN_FAILURE',
  LOGOUT: 'LOGOUT',
  SET_INITIALIZED: 'SET_INITIALIZED',
  SET_BACKEND_STATUS: 'SET_BACKEND_STATUS',
};

const initialState = {
  user: null,
  isLoading: false,
  isInitialized: false,
  isBackendAvailable: true,
  error: null,
};

const authReducer = (state, action) => {
  log('Dispatching action: %s', action.type);
  switch (action.type) {
    case actionTypes.LOGIN_START:
      return { ...state, isLoading: true, error: null };
    case actionTypes.LOGIN_SUCCESS:
      return { ...state, isLoading: false, user: action.payload };
    case actionTypes.LOGIN_FAILURE:
      return { ...state, isLoading: false, error: action.payload };
    case actionTypes.LOGOUT:
      return { ...state, user: null };
    case actionTypes.SET_INITIALIZED:
      return { ...state, isInitialized: true };
    case actionTypes.SET_BACKEND_STATUS:
      return { ...state, isBackendAvailable: action.payload };
    default:
      return state;
  }
};

const AuthProvider = ({ children }) => {
  const [storedUser, setStoredUser] = useLocalStorage('user', null);
  const [state, dispatch] = useReducer(authReducer, {
    ...initialState,
    user: storedUser,
  });

  useEffect(() => {
    const initialize = async () => {
      try {
        log('Initializing API...');
        await enhancedApi.initialize({
          schoolId: state.user?.schoolId || 'default-school',
          passphrase: 'default-secure-passphrase',
          migrateFromInMemory: !localStorage.getItem('api_initialized')
        });
        localStorage.setItem('api_initialized', 'true');
        log('API initialized successfully.');

        enhancedApi.onBackendStatusChange((isAvailable) => {
          log('Backend status changed: %s', isAvailable);
          dispatch({ type: actionTypes.SET_BACKEND_STATUS, payload: isAvailable });
        });
        enhancedApi.startHealthChecking();
        log('Health checking started.');

      } catch (error) {
        log('Failed to initialize API: %o', error);
      } finally {
        dispatch({ type: actionTypes.SET_INITIALIZED });
      }
    };

    initialize();

    return () => {
      enhancedApi.stopHealthChecking();
      log('Health checking stopped.');
    };
  }, [state.user?.schoolId]);

  const login = async ({ email, password }) => {
    dispatch({ type: actionTypes.LOGIN_START });
    try {
      log('Attempting login for user: %s', email);
      const result = await enhancedApi.login(email, password);
      
      const userData = result.success ? result.user : result; // Handle legacy format
      const user = {
        ...userData,
        schoolId: userData.schoolId || 'default-school',
        token: result.token || null
      };

      log('Login successful for user: %o', user);
      setStoredUser(user);
      dispatch({ type: actionTypes.LOGIN_SUCCESS, payload: user });

      if (enhancedApi.backendApi && user.token) {
        enhancedApi.backendApi.setAuth(user.token, user.schoolId);
      }
      
      return { success: true, user };
    } catch (error) {
      log('Login failed: %o', error);
      dispatch({ type: actionTypes.LOGIN_FAILURE, payload: error.message });
      return { success: false, error: error.message || 'Login failed' };
    }
  };

  const logout = async () => {
    log('Logging out user.');
    try {
      await enhancedApi.logout();
    } catch (error) {
      log('Logout API call failed, proceeding with client-side logout: %o', error);
    }
    
    setStoredUser(null);
    dispatch({ type: actionTypes.LOGOUT });
    
    if (enhancedApi.backendApi) {
      enhancedApi.backendApi.clearAuth();
    }
    log('User logged out.');
  };

  const value = {
    user: state.user,
    isLoading: state.isLoading,
    isInitialized: state.isInitialized,
    isBackendAvailable: state.isBackendAvailable,
    error: state.error,
    isAuthenticated: !!state.user,
    isHeadteacher: state.user?.role === 'headteacher',
    isTeacher: state.user?.role === 'teacher',
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export { useAuth, AuthProvider };