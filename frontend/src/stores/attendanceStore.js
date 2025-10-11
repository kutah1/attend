import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useAttendanceStore = create(
  persist(
    (set) => ({
      // User state
      currentUser: null,
      setCurrentUser: (user) => set({ currentUser: user }),
      logout: () => set({ currentUser: null }),

      // Students state
      students: [
        { id: 1, name: 'John Doe', class: '10A', rollNumber: '101' },
        { id: 2, name: 'Jane Smith', class: '10B', rollNumber: '102' },
        { id: 3, name: 'Mike Johnson', class: '9A', rollNumber: '103' },
        { id: 4, name: 'Sarah Williams', class: '9B', rollNumber: '104' },
        { id: 5, name: 'Tom Brown', class: '11A', rollNumber: '105' },
      ],
      addStudent: (student) =>
        set((state) => ({ students: [...state.students, { ...student, id: Date.now() }] })),
      updateStudent: (id, data) =>
        set((state) => ({
          students: state.students.map((s) => (s.id === id ? { ...s, ...data } : s)),
        })),
      deleteStudent: (id) =>
        set((state) => ({
          students: state.students.filter((s) => s.id !== id),
        })),

      // Teachers state
      teachers: [
        { id: 1, name: 'Mr. Anderson', subject: 'Mathematics', contact: '123-456-7890' },
        { id: 2, name: 'Mrs. Davis', subject: 'English', contact: '234-567-8901' },
        { id: 3, name: 'Mr. Wilson', subject: 'Science', contact: '345-678-9012' },
        { id: 4, name: 'Ms. Taylor', subject: 'History', contact: '456-789-0123' },
        { id: 5, name: 'Mr. Martinez', subject: 'Physics', contact: '567-890-1234' },
      ],
      addTeacher: (teacher) =>
        set((state) => ({ teachers: [...state.teachers, { ...teacher, id: Date.now() }] })),
      updateTeacher: (id, data) =>
        set((state) => ({
          teachers: state.teachers.map((t) => (t.id === id ? { ...t, ...data } : t)),
        })),
      deleteTeacher: (id) =>
        set((state) => ({
          teachers: state.teachers.filter((t) => t.id !== id),
        })),

      // Attendance state
      attendance: {
        '10A': [
          { studentId: 1, status: 'present', date: '2025-10-01' },
          { studentId: 1, status: 'present', date: '2025-10-02' },
          { studentId: 1, status: 'absent', date: '2025-10-03' },
          { studentId: 2, status: 'present', date: '2025-10-01' },
          { studentId: 2, status: 'present', date: '2025-10-02' },
          { studentId: 2, status: 'present', date: '2025-10-03' },
        ],
        '10B': [
          { studentId: 3, status: 'present', date: '2025-10-01' },
          { studentId: 3, status: 'absent', date: '2025-10-02' },
          { studentId: 4, status: 'present', date: '2025-10-01' },
          { studentId: 4, status: 'present', date: '2025-10-02' },
        ],
      },
      setAttendance: (classId, date, data) =>
        set((state) => ({
          attendance: {
            ...state.attendance,
            [classId]: [
              ...(state.attendance[classId] || []),
              { date, ...data },
            ],
          },
        })),
      getAttendance: (classId) => {
        const state = useAttendanceStore.getState();
        return state.attendance[classId] || [];
      },
    }),
    {
      name: 'attendance-storage',
    }
  )
);

export default useAttendanceStore;