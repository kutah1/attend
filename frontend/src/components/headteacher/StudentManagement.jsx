import React, { useState } from 'react';
import { 
  Users, 
  Plus, 
  Search, 
  Filter,
  Edit3,
  Trash2,
  Mail,
  Phone,
  MapPin,
  Calendar,
  GraduationCap,
  TrendingUp,
  Eye,
  X,
  Check,
  AlertCircle,
  Settings
} from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { MOCK_STUDENTS } from '../../data/mockData';
import { toast } from 'sonner';

// Add Student Form Component
const AddStudentForm = ({ onClose, onSubmit }) => {
  const [formData, setFormData] = useState({
    name: '',
    studentId: '',
    className: '',
    classId: '',
    parentName: '',
    parentPhone: '',
    parentEmail: '',
    address: '',
    dateOfBirth: '',
    enrollmentDate: '',
    isActive: true,
    attendanceRate: 95,
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=default'
  });

  const [errors, setErrors] = useState({});

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.studentId.trim()) newErrors.studentId = 'Student ID is required';
    if (!formData.className.trim()) newErrors.className = 'Class is required';
    if (!formData.parentName.trim()) newErrors.parentName = 'Parent name is required';
    if (!formData.parentPhone.trim()) newErrors.parentPhone = 'Parent phone is required';
    if (!formData.dateOfBirth) newErrors.dateOfBirth = 'Date of birth is required';
    if (!formData.enrollmentDate) newErrors.enrollmentDate = 'Enrollment date is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit(formData);
      onClose();
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Student Name *
          </label>
          <Input
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="Enter student name"
            className={errors.name ? 'border-red-500' : ''}
          />
          {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Student ID *
          </label>
          <Input
            value={formData.studentId}
            onChange={(e) => handleChange('studentId', e.target.value)}
            placeholder="Enter student ID"
            className={errors.studentId ? 'border-red-500' : ''}
          />
          {errors.studentId && <p className="text-red-500 text-xs mt-1">{errors.studentId}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Class *
          </label>
          <select
            value={formData.className}
            onChange={(e) => {
              handleChange('className', e.target.value);
              handleChange('classId', e.target.value.toLowerCase().replace(' ', '-'));
            }}
            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${errors.className ? 'border-red-500' : 'border-gray-300'}`}
          >
            <option value="">Select Class</option>
            <option value="Class 5A">Class 5A</option>
            <option value="Class 5B">Class 5B</option>
            <option value="Class 6A">Class 6A</option>
            <option value="Class 6B">Class 6B</option>
          </select>
          {errors.className && <p className="text-red-500 text-xs mt-1">{errors.className}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Parent Name *
          </label>
          <Input
            value={formData.parentName}
            onChange={(e) => handleChange('parentName', e.target.value)}
            placeholder="Enter parent name"
            className={errors.parentName ? 'border-red-500' : ''}
          />
          {errors.parentName && <p className="text-red-500 text-xs mt-1">{errors.parentName}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Parent Phone *
          </label>
          <Input
            value={formData.parentPhone}
            onChange={(e) => handleChange('parentPhone', e.target.value)}
            placeholder="Enter parent phone"
            className={errors.parentPhone ? 'border-red-500' : ''}
          />
          {errors.parentPhone && <p className="text-red-500 text-xs mt-1">{errors.parentPhone}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Parent Email
          </label>
          <Input
            type="email"
            value={formData.parentEmail}
            onChange={(e) => handleChange('parentEmail', e.target.value)}
            placeholder="Enter parent email"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Date of Birth *
          </label>
          <Input
            type="date"
            value={formData.dateOfBirth}
            onChange={(e) => handleChange('dateOfBirth', e.target.value)}
            className={errors.dateOfBirth ? 'border-red-500' : ''}
          />
          {errors.dateOfBirth && <p className="text-red-500 text-xs mt-1">{errors.dateOfBirth}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Enrollment Date *
          </label>
          <Input
            type="date"
            value={formData.enrollmentDate}
            onChange={(e) => handleChange('enrollmentDate', e.target.value)}
            className={errors.enrollmentDate ? 'border-red-500' : ''}
          />
          {errors.enrollmentDate && <p className="text-red-500 text-xs mt-1">{errors.enrollmentDate}</p>}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Address
        </label>
        <textarea
          value={formData.address}
          onChange={(e) => handleChange('address', e.target.value)}
          placeholder="Enter student address"
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="isActive"
          checked={formData.isActive}
          onChange={(e) => handleChange('isActive', e.target.checked)}
          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
        <label htmlFor="isActive" className="text-sm font-medium text-gray-700">
          Active Student
        </label>
      </div>

      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">
          <Plus className="h-4 w-4 mr-2" />
          Add Student
        </Button>
      </div>
    </form>
  );
};

// Edit Student Form Component
const EditStudentForm = ({ student, onClose, onSubmit }) => {
  const [formData, setFormData] = useState({
    ...student,
    dateOfBirth: student.dateOfBirth || '',
    enrollmentDate: student.enrollmentDate || '',
    address: student.address || '',
    parentEmail: student.parentEmail || ''
  });

  const [errors, setErrors] = useState({});

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.studentId.trim()) newErrors.studentId = 'Student ID is required';
    if (!formData.className.trim()) newErrors.className = 'Class is required';
    if (!formData.parentName.trim()) newErrors.parentName = 'Parent name is required';
    if (!formData.parentPhone.trim()) newErrors.parentPhone = 'Parent phone is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Student Name *
          </label>
          <Input
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="Enter student name"
            className={errors.name ? 'border-red-500' : ''}
          />
          {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Student ID *
          </label>
          <Input
            value={formData.studentId}
            onChange={(e) => handleChange('studentId', e.target.value)}
            placeholder="Enter student ID"
            className={errors.studentId ? 'border-red-500' : ''}
          />
          {errors.studentId && <p className="text-red-500 text-xs mt-1">{errors.studentId}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Class *
          </label>
          <select
            value={formData.className}
            onChange={(e) => {
              handleChange('className', e.target.value);
              handleChange('classId', e.target.value.toLowerCase().replace(' ', '-'));
            }}
            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${errors.className ? 'border-red-500' : 'border-gray-300'}`}
          >
            <option value="">Select Class</option>
            <option value="Class 5A">Class 5A</option>
            <option value="Class 5B">Class 5B</option>
            <option value="Class 6A">Class 6A</option>
            <option value="Class 6B">Class 6B</option>
          </select>
          {errors.className && <p className="text-red-500 text-xs mt-1">{errors.className}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Parent Name *
          </label>
          <Input
            value={formData.parentName}
            onChange={(e) => handleChange('parentName', e.target.value)}
            placeholder="Enter parent name"
            className={errors.parentName ? 'border-red-500' : ''}
          />
          {errors.parentName && <p className="text-red-500 text-xs mt-1">{errors.parentName}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Parent Phone *
          </label>
          <Input
            value={formData.parentPhone}
            onChange={(e) => handleChange('parentPhone', e.target.value)}
            placeholder="Enter parent phone"
            className={errors.parentPhone ? 'border-red-500' : ''}
          />
          {errors.parentPhone && <p className="text-red-500 text-xs mt-1">{errors.parentPhone}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Parent Email
          </label>
          <Input
            type="email"
            value={formData.parentEmail}
            onChange={(e) => handleChange('parentEmail', e.target.value)}
            placeholder="Enter parent email"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Date of Birth
          </label>
          <Input
            type="date"
            value={formData.dateOfBirth}
            onChange={(e) => handleChange('dateOfBirth', e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Enrollment Date
          </label>
          <Input
            type="date"
            value={formData.enrollmentDate}
            onChange={(e) => handleChange('enrollmentDate', e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Attendance Rate
          </label>
          <Input
            type="number"
            min="0"
            max="100"
            value={formData.attendanceRate}
            onChange={(e) => handleChange('attendanceRate', parseInt(e.target.value) || 0)}
            placeholder="Enter attendance rate"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Address
        </label>
        <textarea
          value={formData.address}
          onChange={(e) => handleChange('address', e.target.value)}
          placeholder="Enter student address"
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      <div className="flex items-center space-x-2">
        <input
          type="checkbox"
          id="isActiveEdit"
          checked={formData.isActive}
          onChange={(e) => handleChange('isActive', e.target.checked)}
          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
        <label htmlFor="isActiveEdit" className="text-sm font-medium text-gray-700">
          Active Student
        </label>
      </div>

      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">
          <Check className="h-4 w-4 mr-2" />
          Update Student
        </Button>
      </div>
    </form>
  );
};

// Utility function for badge variant based on attendance rate
const getAttendanceBadgeVariant = (rate) => {
  if (rate >= 95) return 'success';
  if (rate >= 90) return 'warning';
  return 'destructive';
};

// Student Details Modal Component
const StudentDetailsModal = ({ student }) => {
  if (!student) return null;

  return (
    <div className="space-y-6">
      <DialogHeader>
        <DialogTitle className="flex items-center space-x-3">
          <img
            src={student.avatar}
            alt={student.name}
            className="h-12 w-12 rounded-full object-cover"
          />
          <div>
            <h2 className="text-xl font-bold">{student.name}</h2>
            <p className="text-gray-600">{student.studentId}</p>
          </div>
        </DialogTitle>
      </DialogHeader>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h3 className="font-semibold text-gray-900 border-b pb-2">Student Information</h3>
          
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <GraduationCap className="h-4 w-4 text-gray-500" />
              <span className="text-sm text-gray-600">Class:</span>
              <Badge variant="secondary">{student.className}</Badge>
            </div>
            
            <div className="flex items-center space-x-2">
              <TrendingUp className="h-4 w-4 text-gray-500" />
              <span className="text-sm text-gray-600">Attendance Rate:</span>
              <Badge variant={getAttendanceBadgeVariant(student.attendanceRate)}>
                {student.attendanceRate}%
              </Badge>
            </div>
            
            <div className="flex items-center space-x-2">
              <Calendar className="h-4 w-4 text-gray-500" />
              <span className="text-sm text-gray-600">Status:</span>
              <Badge variant={student.isActive ? "success" : "destructive"}>
                {student.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="font-semibold text-gray-900 border-b pb-2">Parent Contact</h3>
          
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Users className="h-4 w-4 text-gray-500" />
              <span className="text-sm text-gray-600">Parent:</span>
              <span className="text-sm font-medium">{student.parentName}</span>
            </div>
            
            <div className="flex items-center space-x-2">
              <Phone className="h-4 w-4 text-gray-500" />
              <span className="text-sm text-gray-600">Phone:</span>
              <span className="text-sm font-medium">{student.parentPhone}</span>
            </div>
            
            {student.parentEmail && (
              <div className="flex items-center space-x-2">
                <Mail className="h-4 w-4 text-gray-500" />
                <span className="text-sm text-gray-600">Email:</span>
                <span className="text-sm font-medium">{student.parentEmail}</span>
              </div>
            )}
            
            {student.address && (
              <div className="flex items-start space-x-2">
                <MapPin className="h-4 w-4 text-gray-500 mt-0.5" />
                <span className="text-sm text-gray-600">Address:</span>
                <span className="text-sm font-medium">{student.address}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="space-y-4">
        <h3 className="font-semibold text-gray-900 border-b pb-2">Recent Activity</h3>
        <div className="space-y-2">
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <span className="text-sm text-green-700">Present today</span>
            <span className="text-xs text-green-600">9:00 AM</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-sm text-gray-700">Assignment submitted</span>
            <span className="text-xs text-gray-600">Yesterday</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
            <span className="text-sm text-blue-700">Parent meeting scheduled</span>
            <span className="text-xs text-blue-600">Tomorrow</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const StudentManagement = () => {
  const [students, setStudents] = useState(MOCK_STUDENTS);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClass, setSelectedClass] = useState('all');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [isEditingStudent, setIsEditingStudent] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    status: 'all',
    attendanceRange: 'all',
    enrollmentDate: 'all'
  });

  const filteredStudents = students.filter(student => {
    const matchesSearch = student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         student.studentId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesClass = selectedClass === 'all' || student.classId === selectedClass;
    const matchesStatus = filters.status === 'all' || 
                         (filters.status === 'active' && student.isActive) ||
                         (filters.status === 'inactive' && !student.isActive);
    const matchesAttendance = filters.attendanceRange === 'all' ||
                             (filters.attendanceRange === 'excellent' && student.attendanceRate >= 95) ||
                             (filters.attendanceRange === 'good' && student.attendanceRate >= 90 && student.attendanceRate < 95) ||
                             (filters.attendanceRange === 'poor' && student.attendanceRate < 90);
    
    return matchesSearch && matchesClass && matchesStatus && matchesAttendance;
  });

  const handleDeleteStudent = (studentId) => {
    setStudents(students.filter(s => s.id !== studentId));
    toast.success('Student removed successfully');
  };

  const handleEditStudent = (student) => {
    setEditingStudent(student);
    setIsEditingStudent(true);
  };

  const handleUpdateStudent = (updatedStudent) => {
    setStudents(students.map(s => s.id === updatedStudent.id ? updatedStudent : s));
    toast.success('Student updated successfully');
    setIsEditingStudent(false);
    setEditingStudent(null);
  };

  const handleAddStudent = (newStudent) => {
    const studentWithId = { ...newStudent, id: Date.now().toString() };
    setStudents([...students, studentWithId]);
    toast.success('Student added successfully');
    setIsAddingStudent(false);
  };

  const getAttendanceStatusColor = (rate) => {
    if (rate >= 95) return 'text-green-600';
    if (rate >= 90) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getAttendanceBadgeVariant = (rate) => {
    if (rate >= 95) return 'success';
    if (rate >= 90) return 'warning';
    return 'destructive';
  };

  return (
    <div className="space-y-4 md:space-y-6 p-2 md:p-0">
      {/* Header - Responsive */}
      <div className="flex flex-col space-y-4 md:flex-row md:items-center md:justify-between md:space-y-0">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900 flex items-center">
            <Users className="h-6 w-6 md:h-8 md:w-8 text-blue-600 mr-2 md:mr-3" />
            Student Management
          </h1>
          <p className="text-sm md:text-base text-gray-600 mt-1">Manage student information and enrollment</p>
        </div>
        
        <Dialog open={isAddingStudent} onOpenChange={setIsAddingStudent}>
          <DialogTrigger asChild>
            <Button className="animate-bounce-in w-full md:w-auto">
              <Plus className="h-4 w-4 mr-2" />
              Add Student
            </Button>
          </DialogTrigger>
          <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Student</DialogTitle>
            </DialogHeader>
            <AddStudentForm 
              onClose={() => setIsAddingStudent(false)} 
              onSubmit={handleAddStudent}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards - Responsive Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
        <Card className="animate-fade-in">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center">
              <div className="p-2 md:p-3 bg-blue-100 rounded-lg">
                <Users className="h-4 w-4 md:h-6 md:w-6 text-blue-600" />
              </div>
              <div className="ml-3 md:ml-4">
                <p className="text-xs md:text-sm font-medium text-gray-600">Total Students</p>
                <p className="text-lg md:text-2xl font-bold text-gray-900">{students.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="animate-fade-in" style={{ animationDelay: '0.1s' }}>
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center">
              <div className="p-2 md:p-3 bg-green-100 rounded-lg">
                <TrendingUp className="h-4 w-4 md:h-6 md:w-6 text-green-600" />
              </div>
              <div className="ml-3 md:ml-4">
                <p className="text-xs md:text-sm font-medium text-gray-600">Avg Attendance</p>
                <p className="text-lg md:text-2xl font-bold text-gray-900">94.2%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center">
              <div className="p-2 md:p-3 bg-purple-100 rounded-lg">
                <GraduationCap className="h-4 w-4 md:h-6 md:w-6 text-purple-600" />
              </div>
              <div className="ml-3 md:ml-4">
                <p className="text-xs md:text-sm font-medium text-gray-600">Active Students</p>
                <p className="text-lg md:text-2xl font-bold text-gray-900">{students.filter(s => s.isActive).length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="animate-fade-in" style={{ animationDelay: '0.3s' }}>
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center">
              <div className="p-2 md:p-3 bg-orange-100 rounded-lg">
                <Calendar className="h-4 w-4 md:h-6 md:w-6 text-orange-600" />
              </div>
              <div className="ml-3 md:ml-4">
                <p className="text-xs md:text-sm font-medium text-gray-600">New This Term</p>
                <p className="text-lg md:text-2xl font-bold text-gray-900">12</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search - Responsive */}
      <Card>
        <CardContent className="p-4 md:p-6">
          <div className="space-y-4">
            {/* Basic Filters */}
            <div className="flex flex-col space-y-3 md:space-y-0 md:flex-row md:space-x-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Search students by name or ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              
              <div className="flex flex-col space-y-2 md:space-y-0 md:flex-row md:space-x-2">
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                >
                  <option value="all">All Classes</option>
                  <option value="class-5a">Class 5A</option>
                  <option value="class-5b">Class 5B</option>
                  <option value="class-6a">Class 6A</option>
                </select>
                
                <Button 
                  variant="outline"
                  size="sm"
                  onClick={() => setShowFilters(!showFilters)}
                  className="w-full md:w-auto"
                >
                  <Filter className="h-4 w-4 mr-2" />
                  More Filters
                </Button>
              </div>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
              <div className="border-t pt-4 space-y-3 md:space-y-0 md:grid md:grid-cols-3 md:gap-4 animate-fade-in">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={filters.status}
                    onChange={(e) => setFilters({...filters, status: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                  >
                    <option value="all">All Students</option>
                    <option value="active">Active Only</option>
                    <option value="inactive">Inactive Only</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Attendance Range</label>
                  <select
                    value={filters.attendanceRange}
                    onChange={(e) => setFilters({...filters, attendanceRange: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                  >
                    <option value="all">All Ranges</option>
                    <option value="excellent">Excellent (95%+)</option>
                    <option value="good">Good (90-94%)</option>
                    <option value="poor">Needs Attention (&lt;90%)</option>
                  </select>
                </div>
                
                <div className="flex items-end">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setFilters({status: 'all', attendanceRange: 'all', enrollmentDate: 'all'})}
                    className="w-full"
                  >
                    <X className="h-4 w-4 mr-2" />
                    Clear Filters
                  </Button>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Students Table - Responsive */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Students ({filteredStudents.length})</span>
            {filteredStudents.length !== students.length && (
              <Badge variant="secondary" className="text-xs">
                Filtered
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Mobile Card View */}
          <div className="block md:hidden space-y-4">
            {filteredStudents.map((student, index) => (
              <Card key={student.id} className="animate-fade-in" style={{ animationDelay: `${index * 0.05}s` }}>
                <CardContent className="p-4">
                  <div className="flex items-start space-x-3">
                    <img
                      src={student.avatar}
                      alt={student.name}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium text-gray-900 truncate">{student.name}</h3>
                        <Badge variant={student.isActive ? "success" : "destructive"} className="text-xs">
                          {student.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      
                      <div className="space-y-1 text-sm text-gray-600">
                        <p><span className="font-medium">ID:</span> {student.studentId}</p>
                        <p><span className="font-medium">Class:</span> {student.className}</p>
                        <p><span className="font-medium">Parent:</span> {student.parentName}</p>
                        <div className="flex items-center justify-between">
                          <span className="font-medium">Attendance:</span>
                          <Badge variant={getAttendanceBadgeVariant(student.attendanceRate)}>
                            {student.attendanceRate}%
                          </Badge>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2 mt-3">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => setSelectedStudent(student)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
                            <StudentDetailsModal student={selectedStudent} />
                          </DialogContent>
                        </Dialog>
                        
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleEditStudent(student)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleDeleteStudent(student.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Student</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Student ID</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Class</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Attendance</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Contact</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student, index) => (
                  <tr 
                    key={student.id} 
                    className="border-b border-gray-100 hover:bg-gray-50 transition-colors animate-fade-in"
                    style={{ animationDelay: `${index * 0.05}s` }}
                  >
                    <td className="py-4 px-4">
                      <div className="flex items-center">
                        <img
                          src={student.avatar}
                          alt={student.name}
                          className="h-10 w-10 rounded-full object-cover mr-3"
                        />
                        <div>
                          <p className="font-medium text-gray-900">{student.name}</p>
                          <p className="text-sm text-gray-500">{student.parentName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="font-mono text-sm">{student.studentId}</span>
                    </td>
                    <td className="py-4 px-4">
                      <Badge variant="secondary">{student.className}</Badge>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`font-semibold ${getAttendanceStatusColor(student.attendanceRate)}`}>
                        {student.attendanceRate}%
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <div className="text-sm">
                        <p className="flex items-center text-gray-600">
                          <Phone className="h-3 w-3 mr-1" />
                          {student.parentPhone}
                        </p>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <Badge variant={student.isActive ? "success" : "destructive"}>
                        {student.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center space-x-2">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => setSelectedStudent(student)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl">
                            <StudentDetailsModal student={selectedStudent} />
                          </DialogContent>
                        </Dialog>
                        
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleEditStudent(student)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleDeleteStudent(student.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Empty State */}
          {filteredStudents.length === 0 && (
            <div className="text-center py-12">
              <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No students found</h3>
              <p className="text-gray-500 mb-4">Try adjusting your search or filter criteria</p>
              <Button variant="outline" onClick={() => {
                setSearchTerm('');
                setSelectedClass('all');
                setFilters({status: 'all', attendanceRange: 'all', enrollmentDate: 'all'});
                setShowFilters(false);
              }}>
                Clear all filters
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Student Dialog */}
      <Dialog open={isEditingStudent} onOpenChange={setIsEditingStudent}>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Student</DialogTitle>
          </DialogHeader>
          {editingStudent && (
            <EditStudentForm 
              student={editingStudent}
              onClose={() => setIsEditingStudent(false)} 
              onSubmit={handleUpdateStudent}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};


export default StudentManagement;