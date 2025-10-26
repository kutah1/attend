import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '../utils/supabaseClient';
import ErrorHandler from '../utils/errorHandler';
import { db } from '../db';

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
          // First try to find the teacher in local DB
          const teacher = await db.teachers_local.where('email').equals(email).first();
          
          if (!teacher) {
            // If not found locally, try Supabase auth
            const { data, error } = await supabase.auth.signInWithPassword({
              email,
              password
            });

            if (error) throw error;

            const { user, session } = data;
            
            // Get full teacher data from Supabase
            const { data: teacherData, error: teacherError } = await supabase
              .from('teachers_cloud')
              .select('*')
              .eq('id', user.id)
              .single();

            if (teacherError) throw teacherError;

            // Store teacher data locally
            await db.teachers_local.put({
              id: teacherData.id,
              teacher_code: teacherData.teacher_code,
              school_id: teacherData.school_id,
              first_name: teacherData.first_name,
              last_name: teacherData.last_name,
              email: teacherData.email,
              role: teacherData.role,
              approved: teacherData.approved,
              is_deleted: teacherData.is_deleted,
              created_at: teacherData.created_at,
              updated_at: teacherData.updated_at,
              needs_sync: 0,
              local_updated_at: new Date().toISOString(),
              server_updated_at: teacherData.updated_at
            });

            const userData = {
              id: user.id,
              email: user.email,
              role: teacherData.role,
              schoolId: teacherData.school_id,
              token: session.access_token,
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

            return userData;
          } else {
            // Use local teacher data when offline
            const userData = {
              id: teacher.id,
              email: teacher.email,
              role: teacher.role,
              schoolId: teacher.school_id,
              profile: teacher
            };

            set({
              user: userData,
              isAuthenticated: true,
              role: userData.role,
              schoolId: userData.schoolId,
              error: null
            });

            return userData;
          }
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