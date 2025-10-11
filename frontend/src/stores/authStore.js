import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      role: null, // 'headteacher' or 'teacher'
      schoolId: null,
      token: null,

      login: (userData) => set({
        user: userData,
        isAuthenticated: true,
        role: userData.role,
        schoolId: userData.schoolId,
        token: userData.token,
      }),

      logout: () => set({
        user: null,
        isAuthenticated: false,
        role: null,
        schoolId: null,
        token: null,
      }),

      updateUser: (userData) => set((state) => ({
        user: { ...state.user, ...userData },
      })),
    }),
    {
      name: 'auth-storage',
    }
  )
);

export default useAuthStore;