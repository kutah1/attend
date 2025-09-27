import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import authService from '../services/auth';

// Note: Mock users are kept as fallback for development/testing
const MOCK_USERS = [
  {
    id: '1',
    email: 'headteacher@school.edu',
    name: 'Dr. Sarah Johnson',
    role: 'headteacher',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b2e1b1b7?w=150&h=150&fit=crop&crop=face',
    phone: '+1 (555) 123-4567',
    employeeId: 'HT001',
    createdAt: '2024-01-15T08:00:00Z',
    lastLogin: '2024-12-10T09:30:00Z'
  },
  {
    id: '2',
    email: 'teacher@school.edu',
    name: 'Mr. James Wilson',
    role: 'teacher',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face',
    phone: '+1 (555) 987-6543',
    employeeId: 'T001',
    createdAt: '2024-02-01T08:00:00Z',
    lastLogin: '2024-12-10T08:45:00Z'
  },
  {
    id: '3',
    email: 'teacher2@school.edu',
    name: 'Ms. Emily Davis',
    role: 'teacher',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face',
    phone: '+1 (555) 456-7890',
    employeeId: 'T002',
    createdAt: '2024-02-15T08:00:00Z',
    lastLogin: '2024-12-09T16:20:00Z'
  }
];

// Environment flag to determine if we should use mock data (for development)
const USE_MOCK_AUTH = false; // Set to false to use real API

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      _hasHydrated: false, // Add hydration flag

      login: async (credentials) => {
        set({ isLoading: true, error: null });

        try {
          // Real API authentication
          if (!USE_MOCK_AUTH) {
            const userData = await authService.login(credentials);
            
            // Get additional user profile data if needed
            let fullUserData = userData;
            
            // If we only have basic data from login, fetch the full profile
            if (!userData.full_name && userData.token) {
              try {
                const profileResponse = await authService.getProfile();
                fullUserData = { ...userData, ...profileResponse };
              } catch (error) {
                console.error("Error fetching user profile:", error);
              }
            }
            
            // Format user data from API response
            const user = {
              id: userData.id,
              teacher_code: userData.teacher_code,
              role: userData.role,
              school_id: userData.school_id,
              email: fullUserData.email || '',
              name: fullUserData.full_name || 'User',
              avatar: fullUserData.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(fullUserData.full_name || 'User')}`,
              phone: fullUserData.phone || '',
              employeeId: userData.teacher_code || '',
              createdAt: fullUserData.created_at || new Date().toISOString(),
              lastLogin: new Date().toISOString(),
              token: userData.token
            };

            set({
              user,
              isAuthenticated: true,
              isLoading: false,
              error: null
            });
            
            return user;
          } 
          
          // Mock authentication (fallback for development)
          else {
            // Simulate API call delay
            await new Promise(resolve => setTimeout(resolve, 1500));

            // Find user by email (mock authentication)
            const user = MOCK_USERS.find(u => u.email === credentials.email);

            if (!user) {
              throw new Error('Invalid email or password');
            }

            // For demo purposes, any password works
            if (!credentials.password) {
              throw new Error('Password is required');
            }

            // Update last login
            const updatedUser = {
              ...user,
              lastLogin: new Date().toISOString()
            };

            set({
              user: updatedUser,
              isAuthenticated: true,
              isLoading: false,
              error: null
            });
            
            return updatedUser;
          }
        } catch (error) {
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: error.message || 'Login failed'
          });
          throw error;
        }
      },

      logout: () => {
        // Use auth service to clear token from storage
        if (!USE_MOCK_AUTH) {
          authService.logout();
        }
        
        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          error: null
        });
      },

      clearError: () => {
        set({ error: null });
      },

      setHasHydrated: (hasHydrated) => {
        set({ _hasHydrated: hasHydrated });
      }
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      }
    }
  )
);

// Utility functions
export const getCurrentUser = () => useAuthStore.getState().user;
export const isHeadteacher = () => getCurrentUser()?.role === 'headteacher';
export const isTeacher = () => getCurrentUser()?.role === 'teacher';