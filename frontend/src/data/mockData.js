export const users = [
  {
    id: 1,
    email: 'headteacher@school.edu',
    password: 'admin123',
    name: 'John Smith',
    role: 'headteacher',
    schoolId: 'school-1'
  },
  {
    id: 2,
    email: 'teacher@school.edu',
    password: 'teacher123',
    name: 'Jane Doe',
    role: 'teacher',
    schoolId: 'school-1'
  },
  {
    id: 3,
    email: 'physics.teacher@school.edu',
    password: 'physics123',
    name: 'Robert Wilson',
    role: 'teacher',
    subject: 'Physics',
    schoolId: 'school-1'
  }
];

export const students = [
  { id: 1, name: 'Alice Johnson', class: '10A', attendance: 95 },
  { id: 2, name: 'Bob Wilson', class: '10A', attendance: 88 },
  { id: 3, name: 'Carol Smith', class: '10B', attendance: 92 },
  { id: 4, name: 'David Brown', class: '10B', attendance: 85 },
  { id: 5, name: 'Eva Davis', class: '11A', attendance: 98 },
];

export const classes = [
  { id: '10A', name: '10A', teacher: 2, students: [1, 2] },
  { id: '10B', name: '10B', teacher: 2, students: [3, 4] },
  { id: '11A', name: '11A', teacher: 3, students: [5] }
];

export const attendance = [
  { id: 1, studentId: 1, date: '2025-09-12', status: 'present', classId: '10A' },
  { id: 2, studentId: 2, date: '2025-09-12', status: 'absent', classId: '10A' },
  { id: 3, studentId: 3, date: '2025-09-12', status: 'present', classId: '10B' },
  { id: 4, studentId: 4, date: '2025-09-12', status: 'late', classId: '10B' },
  { id: 5, studentId: 5, date: '2025-09-12', status: 'present', classId: '11A' },
];

export const reports = [
  {
    id: 1,
    title: 'Monthly Attendance Report',
    date: '2025-09-01',
    data: {
      averageAttendance: 91.6,
      totalStudents: 5,
      presentToday: 3,
      absentToday: 1,
      lateToday: 1
    }
  }
];