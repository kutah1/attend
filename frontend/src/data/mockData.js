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
    isActive: true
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
    isActive: true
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
    isActive: true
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
    classes: ['class-5a', 'class-5b', 'class-6a'],
    joiningDate: '2024-02-01',
    qualification: 'M.Ed Mathematics',
    experience: '8 years',
    isActive: true
  },
  {
    id: '3',
    name: 'Ms. Emily Davis',
    email: 'teacher2@school.edu',
    phone: '+1 (555) 456-7890',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face',
    employeeId: 'T002',
    subject: 'English',
    classes: ['class-4a', 'class-4b'],
    joiningDate: '2024-02-15',
    qualification: 'M.A English Literature',
    experience: '5 years',
    isActive: true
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
    room: 'Room 101'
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
    room: 'Room 102'
  },
  {
    id: 'class-6a',
    name: 'Class 6A',
    grade: '6',
    section: 'A',
    teacherId: '2',
    teacherName: 'Mr. James Wilson',
    studentCount: 30,
    schedule: '9:00 AM - 3:00 PM',
    room: 'Room 201'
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