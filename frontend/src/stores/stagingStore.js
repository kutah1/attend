
import { create } from 'zustand';

const useStagingStore = create((set) => ({
  status: 'idle', // idle, processing, success, error
  error: null,
  recordsToSync: [],
  setStatus: (status) => set({ status }),
  setError: (error) => set({ error }),
  addRecordToSync: (record, tableName, type) => set((state) => ({ // Add 'type' parameter
    recordsToSync: [...state.recordsToSync, { ...record, table: tableName, type: type }], // Add 'type' to the record
  })),
  clearRecordsToSync: () => set({ recordsToSync: [] }),
}));

export default useStagingStore;
