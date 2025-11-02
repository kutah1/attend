import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useClassStore = create(
  persist(
    (set) => ({
      classes: [],
      setClasses: (classes) => set({ classes }),
      lastSync: null,
      setLastSync: (lastSync) => set({ lastSync }),
    }),
    {
      name: 'class-storage', // name of the item in the storage (must be unique)
    }
  )
);

export default useClassStore;
