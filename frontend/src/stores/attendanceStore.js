import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useAttendanceStore = create(
  persist(
    (set) => ({
      attendanceRecords: [],
      setAttendanceRecords: (records) => set({ attendanceRecords: records }),
      lastSync: null,
      setLastSync: (lastSync) => set({ lastSync }),
    }),
    {
      name: 'attendance-storage', // name of the item in the storage (must be unique)
    }
  )
);

export default useAttendanceStore;
