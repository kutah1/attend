import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '../utils/supabaseClient';
import ErrorHandler from '../utils/errorHandler';
import { db } from '../db';
import { localSyncService } from '../services/localSyncService';
import { toast } from 'sonner';

const useAuthStore = create(
  persist(
    (set, get) => ({
      // State
      user: null,
      isAuthenticated: false,
      role: null, // 'headteacher' or 'teacher'
      schoolId: null,
      token: null,
      isLoading: false,
      error: null,

      // Computed
      isHeadteacher: () => get().role === 'headteacher',
      isTeacher: () => get().role === 'teacher',

      // Actions
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
      clearError: () => set({ error: null }),

      login: async (email, password) => {
        set({ isLoading: true, error: null });
        
        try {
          let userSession = null;
          let teacherData = null;
          let localTeacher = null;

          if (navigator.onLine) {
            // Attempt online authentication first
            const { data, error } = await supabase.auth.signInWithPassword({
              email,
              password
            });

            if (error) {
              // If it's a network error, mark userSession as null and let the offline path handle it.
              if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
                toast.warn('Online login failed due to network, attempting offline login.');
                userSession = null; // Explicitly set to null to indicate online failed
              } else {
                throw error; // Real authentication error (e.g., bad credentials)
              }
            } else { // No error from signInWithPassword
              userSession = data?.user;
            }
          }

          // If online login succeeded, or if we are offline, try to get data from local DB
          if (userSession) { // Online login succeeded
            // Fetch fresh teacher data from server
            const { data: serverTeacherData, error: serverTeacherError } = await supabase
              .from('teachers_cloud')
              .select('*')
              .eq('user_id', userSession.id)
              .single();
            
            if (serverTeacherError) {
              throw new Error(`Failed to fetch teacher profile from cloud: ${serverTeacherError.message}`);
            }
            if (!serverTeacherData) {
              throw new Error('User profile not found in cloud database. Please ensure your profile exists and RLS policies allow access.');
            }
            teacherData = serverTeacherData;

            if (!teacherData.approved) {
              throw new Error('Account not approved. Please contact your headteacher.');
            }

            // Update user's JWT metadata with school_id for RLS policies
            const { error: updateError } = await supabase.auth.updateUser({
              data: { school_id: teacherData.school_id }
            });
            if (updateError) {
              toast.error('Failed to update user metadata with school_id:', updateError);
              // Do not throw, as login can still proceed, but RLS might be affected
            }

            // Update local cache with fresh server data
            await db.teachers_local.put({
              id: teacherData.id,
              teacher_code: teacherData.teacher_code,
              school_id: teacherData.school_id,
              first_name: userSession.user_metadata.first_name, 
              last_name: userSession.user_metadata.last_name,
              email: userSession.email,
              role: teacherData.role,
              approved: teacherData.approved,
              is_deleted: teacherData.is_deleted,
              created_at: teacherData.created_at,
              updated_at: teacherData.updated_at,
              needs_sync: 0,
              local_updated_at: new Date().toISOString(),
              server_updated_at: teacherData.updated_at
            });

          } else if (!navigator.onLine) { // Offline path
            localTeacher = await db.teachers_local.where('email').equals(email).first();
            if (!localTeacher) {
              throw new Error('No internet connection and no local data found. Please go online to log in.');
            }
            // For offline, if localTeacher is found, allow access to cached data
            // The isAuthenticated check is removed here to allow access to cached data even if session expired
            teacherData = localTeacher;
          } else { // Should not happen, but as a safeguard
            throw new Error('Login failed due to an unknown reason.');
          }

          // At this point, teacherData should be populated either from server or local cache
          if (!teacherData) {
            throw new Error('Invalid credentials or user not found.');
          }

          const userData = {
            id: userSession?.id || teacherData.user_id || teacherData.id, // Use userSession ID if available, else local
            email: userSession?.email || teacherData.email,
            role: teacherData.role,
            schoolId: teacherData.school_id,
            token: userSession?.access_token || get().token, // Keep old token if offline
            profile: teacherData
          };

          set({
            user: userData,
            isAuthenticated: true,
            role: userData.role,
            schoolId: userData.schoolId,
            token: userData.token,
            error: null
          });

          // Set auth token for local backend sync service
          localSyncService.setAuthToken(userData.token);
          syncService.setTeacherCode(teacherData.teacher_code);
          syncService.setUserRole(teacherData.role);

          return userData;
          
        } catch (error) {
          const handledError = ErrorHandler.handleAuthError(error);
          set({ error: handledError });
          throw handledError;
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        set({ isLoading: true, error: null });
        
        try {
          const { error } = await supabase.auth.signOut();
          if (error) throw error;

          set({
            user: null,
            isAuthenticated: false,
            role: null,
            schoolId: null,
            token: null,
            error: null
          });

          // Clear auth token for local backend sync service
          localSyncService.setAuthToken(null);
        } catch (error) {
          const handledError = ErrorHandler.handleAuthError(error);
          set({ error: handledError });
          throw handledError;
        } finally {
          set({ isLoading: false });
        }
      },

      updateUser: async (userData) => {
        set({ isLoading: true, error: null });
        
        try {
          const { error } = await supabase.auth.updateUser({
            data: userData
          });

          if (error) throw error;

          set((state) => ({
            user: { ...state.user, ...userData },
            error: null
          }));
        } catch (error) {
          const handledError = ErrorHandler.handleAuthError(error);
          set({ error: handledError });
          throw handledError;
        } finally {
          set({ isLoading: false });
        }
      },

      resetPassword: async (email) => {
        set({ isLoading: true, error: null });
        
        try {
          const { error } = await supabase.auth.resetPasswordForEmail(email);
          if (error) throw error;
        } catch (error) {
          const handledError = ErrorHandler.handleAuthError(error);
          set({ error: handledError });
          throw handledError;
        } finally {
          set({ isLoading: false });
        }
      }
    }),
    {
      name: 'auth-storage',
      // Only persist non-sensitive data
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        role: state.role,
        schoolId: state.schoolId
      })
    }
  )
);

export default useAuthStore;