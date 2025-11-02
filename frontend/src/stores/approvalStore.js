import { create } from 'zustand';

const useApprovalStore = create((set) => ({
  pendingTeachers: [],
  pendingStudents: [],
  setPendingTeachers: (pendingTeachers) => set({ pendingTeachers }),
  setPendingStudents: (pendingStudents) => set({ pendingStudents }),
}));

export default useApprovalStore;
