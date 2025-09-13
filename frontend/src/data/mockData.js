// Mock data for the attendance management system

export const MOCK_STUDENTS = [
  {
    id: '1',
    name: 'Alice Johnson',
    studentId: 'ST001',
    classId: 'class-5a',
    className: 'Class 5A',
    grade: '5',
    section: 'A',
    avatar: 'https://images.unsplash.com/photo-1494790108755-2616b2e1b1b7?w=150&h=150&fit=crop&crop=face',
    parentName: 'Robert Johnson',
    parentPhone: '+1 (555) 111-1111',
    address: '123 Oak Street, Springfield',
    dateOfBirth: '2014-03-15',
    enrollmentDate: '2024-09-01',
    isActive: true,
    attendanceRate: 96.5
  },
  {
    id: '2',
    name: 'Bob Smith',
    studentId: 'ST002',
    classId: 'class-5a',
    className: 'Class 5A',
    grade: '5',
    section: 'A',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face',
    parentName: 'Mary Smith',
    parentPhone: '+1 (555) 222-2222',
    address: '456 Pine Avenue, Springfield',
    dateOfBirth: '2014-07-22',
    enrollmentDate: '2024-09-01',
    isActive: true,
    attendanceRate: 92.1
  },
  {
    id: '3',
    name: 'Carol Davis',
    studentId: 'ST003',
    classId: 'class-5b',
    className: 'Class 5B',
    grade: '5',
    section: 'B',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face',
    parentName: 'James Davis',
    parentPhone: '+1 (555) 333-3333',
    address: '789 Elm Road, Springfield',
    dateOfBirth: '2014-11-08',
    enrollmentDate: '2024-09-01',
    isActive: true,
    attendanceRate: 98.2
  },
  {
    id: '4',
    name: 'David Wilson',
    studentId: 'ST004',
    classId: 'class-5a',
    className: 'Class 5A',
    grade: '5',
    section: 'A',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face',
    parentName: 'Linda Wilson',
    parentPhone: '+1 (555) 444-4444',
    address: '321 Maple Drive, Springfield',
    dateOfBirth: '2014-05-12',
    enrollmentDate: '2024-09-01',
    isActive: true,
    attendanceRate: 89.3
  },
  {
    id: '5',
    name: 'Emma Brown',
    studentId: 'ST005',
    classId: 'class-6a',
    className: 'Class 6A',
    grade: '6',
    section: 'A',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face',
    parentName: 'Michael Brown',
    parentPhone: '+1 (555) 555-5555',
    address: '654 Cedar Lane, Springfield',
    dateOfBirth: '2013-09-30',
    enrollmentDate: '2023-09-01',
    isActive: true,
    attendanceRate: 95.7
  }
];

export const MOCK_TEACHERS = [
  {
    id: '2',
    name: 'Mr. James Wilson',
    email: 'teacher@school.edu',
    phone: '+1 (555) 987-6543',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face',
    employeeId: 'T001',
    subject: 'Mathematics',
    department: 'mathematics',
    classes: ['Class 5A', 'Class 5B', 'Class 6A'],
    joiningDate: '2024-02-01',
    qualification: 'M.Ed Mathematics',
    experience: 8,
    isActive: true,
    teachingLoad: 18, // hours per week
    performanceRating: 4.7
  },
  {
    id: '3',
    name: 'Ms. Emily Davis',
    email: 'teacher2@school.edu',
    phone: '+1 (555) 456-7890',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face',
    employeeId: 'T002',
    subject: 'English',
    department: 'english',
    classes: ['Class 4A', 'Class 4B'],
    joiningDate: '2024-02-15',
    qualification: 'M.A English Literature',
    experience: 5,
    isActive: true,
    teachingLoad: 16,
    performanceRating: 4.9
  },
  {
    id: '4',
    name: 'Dr. Sarah Thompson',
    email: 'sarah.thompson@school.edu',
    phone: '+1 (555) 789-0123',
    avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150&h=150&fit=crop&crop=face',
    employeeId: 'T003',
    subject: 'Science',
    department: 'science',
    classes: ['Class 5A', 'Class 6A'],
    joiningDate: '2023-08-15',
    qualification: 'Ph.D Chemistry',
    experience: 12,
    isActive: true,
    teachingLoad: 14,
    performanceRating: 4.8
  }
];

export const MOCK_CLASSES = [
  {
    id: 'class-5a',
    name: 'Class 5A',
    grade: '5',
    section: 'A',
    teacherId: '2',
    teacherName: 'Mr. James Wilson',
    studentCount: 32,
    schedule: '9:00 AM - 3:00 PM',
    room: 'Room 101',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies'],
    averageAttendance: 94.2
  },
  {
    id: 'class-5b',
    name: 'Class 5B',
    grade: '5',
    section: 'B',
    teacherId: '2',
    teacherName: 'Mr. James Wilson',
    studentCount: 28,
    schedule: '9:00 AM - 3:00 PM',
    room: 'Room 102',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies'],
    averageAttendance: 91.7
  },
  {
    id: 'class-6a',
    name: 'Class 6A',
    grade: '6',
    section: 'A',
    teacherId: '4',
    teacherName: 'Dr. Sarah Thompson',
    studentCount: 30,
    schedule: '9:00 AM - 3:00 PM',
    room: 'Room 201',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies'],
    averageAttendance: 96.1
  },
  {
    id: 'class-4a',
    name: 'Class 4A',
    grade: '4',
    section: 'A',
    teacherId: '3',
    teacherName: 'Ms. Emily Davis',
    studentCount: 25,
    schedule: '9:00 AM - 3:00 PM',
    room: 'Room 301',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies'],
    averageAttendance: 93.8
  }
];

export const MOCK_ATTENDANCE = [
  {
    id: '1',
    studentId: '1',
    studentName: 'Alice Johnson',
    classId: 'class-5a',
    date: '2024-12-10',
    status: 'present',
    markedBy: '2',
    markedAt: '2024-12-10T09:15:00Z'
  },
  {
    id: '2',
    studentId: '2',
    studentName: 'Bob Smith',
    classId: 'class-5a',
    date: '2024-12-10',
    status: 'absent',
    markedBy: '2',
    markedAt: '2024-12-10T09:15:00Z'
  },
  {
    id: '3',
    studentId: '3',
    studentName: 'Carol Davis',
    classId: 'class-5b',
    date: '2024-12-10',
    status: 'excused',
    notes: 'Doctor appointment',
    markedBy: '2',
    markedAt: '2024-12-10T09:15:00Z'
  }
];

export const MOCK_DASHBOARD_STATS = {
  totalStudents: 1247,
  totalTeachers: 48,
  totalClasses: 24,
  todayAttendanceRate: 94.5,
  weeklyAttendanceRate: 93.2,
  monthlyAttendanceRate: 94.8,
  presentToday: 1178,
  absentToday: 42,
  excusedToday: 27
};

export const MOCK_RECENT_ACTIVITIES = [
  {
    id: 1,
    type: 'student_enrollment',
    description: 'New student Emma Brown enrolled in Class 6A',
    timestamp: '2024-12-10T10:30:00Z',
    userId: '1',
    userName: 'Dr. Sarah Johnson'
  },
  {
    id: 2,
    type: 'attendance_marked',
    description: 'Attendance marked for Class 5A - 30/32 present',
    timestamp: '2024-12-10T09:15:00Z',
    userId: '2',
    userName: 'Mr. James Wilson'
  },
  {
    id: 3,
    type: 'teacher_update',
    description: 'Teacher profile updated for Ms. Emily Davis',
    timestamp: '2024-12-10T08:45:00Z',
    userId: '1',
    userName: 'Dr. Sarah Johnson'
  },
  {
    id: 4,
    type: 'report_generated',
    description: 'Monthly attendance report generated',
    timestamp: '2024-12-10T07:30:00Z',
    userId: '1',
    userName: 'Dr. Sarah Johnson'
  }
];

export const MOCK_ATTENDANCE_ANALYTICS = {
  dailyStats: {
    present: 118,
    absent: 7,
    excused: 3,
    total: 128
  },
  overallRate: 94.2,
  weeklyTrend: [
    { day: 'Mon', rate: 92 },
    { day: 'Tue', rate: 95 },
    { day: 'Wed', rate: 96 },
    { day: 'Thu', rate: 94 },
    { day: 'Fri', rate: 89 },
    { day: 'Sat', rate: 91 },
    { day: 'Sun', rate: 88 }
  ],
  classComparison: [
    { class: 'Class 5A', rate: 96, students: 32 },
    { class: 'Class 5B', rate: 94, students: 30 },
    { class: 'Class 6A', rate: 92, students: 28 },
    { class: 'Class 6B', rate: 95, students: 31 }
  ],
  studentsAtRisk: [
    {
      id: 1,
      name: 'Sarah Johnson',
      class: 'Class 5A',
      attendanceRate: 78,
      avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b739?w=150&h=150&fit=crop&crop=face'
    },
    {
      id: 2,
      name: 'Michael Brown',
      class: 'Class 6A',
      attendanceRate: 82,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face'
    },
    {
      id: 3,
      name: 'Lisa Davis',
      class: 'Class 5B',
      attendanceRate: 85,
      avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face'
    }
  ],
  recentActivities: [
    {
      id: 1,
      student: 'Emma Wilson',
      class: 'Class 5A',
      type: 'present',
      time: '9:15 AM',
      date: new Date().toISOString()
    },
    {
      id: 2,
      student: 'James Smith',
      class: 'Class 6A',
      type: 'absent',
      time: '9:00 AM',
      date: new Date().toISOString()
    },
    {
      id: 3,
      student: 'Olivia Brown',
      class: 'Class 5B',
      type: 'excused',
      time: '8:45 AM',
      date: new Date().toISOString()
    },
    {
      id: 4,
      student: 'William Jones',
      class: 'Class 6A',
      type: 'present',
      time: '8:30 AM',
      date: new Date().toISOString()
    },
    {
      id: 5,
      student: 'Sophia Garcia',
      class: 'Class 5A',
      type: 'present',
      time: '8:15 AM',
      date: new Date().toISOString()
    }
  ]
};