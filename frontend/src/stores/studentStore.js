import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useStudentStore = create(
  persist(
    (set) => ({
      students: [],
      setStudents: (students) => set({ students }),
      lastSync: null,
      setLastSync: (lastSync) => set({ lastSync }),
    }),
    {
      name: 'student-cloud-storage', // name of the item in the storage (must be unique)
    }
  )
);

export default useStudentStore;
