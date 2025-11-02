import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useTeacherStore = create(
  persist(
    (set) => ({
      teachers: [],
      setTeachers: (teachers) => set({ teachers }),
      lastSync: null,
      setLastSync: (lastSync) => set({ lastSync }),
    }),
    {
      name: 'teacher-cloud-storage', // name of the item in the storage (must be unique)
    }
  )
);

export default useTeacherStore;
