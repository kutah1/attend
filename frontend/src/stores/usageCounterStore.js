import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useUsageCounterStore = create(
  persist(
    (set) => ({
      usageCounters: [],
      setUsageCounters: (counters) => set({ usageCounters: counters }),
      lastSync: null,
      setLastSync: (lastSync) => set({ lastSync }),
    }),
    {
      name: 'usage-counter-storage', // name of the item in the storage (must be unique)
    }
  )
);

export default useUsageCounterStore;
