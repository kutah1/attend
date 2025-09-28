
import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { GraduationCap, Plus, Search, Filter, Edit3, Trash2, Mail, Phone, Check, X } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { useAuthStore } from '../../store/authStore';
import { toast } from 'sonner';
import localTeacherService from '../../services/localTeacherService';

const AddTeacherForm = ({ onClose, onSubmit, schoolId, isSubmitting }) => {
  const { register, handleSubmit, reset, setError, watch, formState: { errors } } = useForm();
  const [formError, setFormError] = useState(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const password = watch("password", "");
  
  // Password strength indicator
  const getPasswordStrength = (password) => {
    if (!password) return { strength: 0, text: '', color: '' };
    
    if (password.length < 8) return { strength: 1, text: 'Weak', color: 'bg-red-500' };
    
    let strength = 0;
    if (password.length >= 8) strength += 1;
    if (password.match(/[A-Z]/)) strength += 1;
    if (password.match(/[0-9]/)) strength += 1;
    if (password.match(/[^A-Za-z0-9]/)) strength += 1;
    
    if (strength === 1) return { strength: 1, text: 'Weak', color: 'bg-red-500' };
    if (strength === 2) return { strength: 2, text: 'Fair', color: 'bg-orange-500' };
    if (strength === 3) return { strength: 3, text: 'Good', color: 'bg-yellow-500' };
    return { strength: 4, text: 'Strong', color: 'bg-green-500' };
  };
  
  const passwordStrength = getPasswordStrength(password);

  const handleFormSubmit = async (data) => {
    setFormError(null);
    try {
      await onSubmit({ ...data, school_id: schoolId });
      reset();
    } catch (error) {
      // Handle API errors and map them to form fields
      if (error.response?.data?.field) {
        setError(error.response.data.field, { 
          type: 'manual', 
          message: error.response.data.error 
        });
      } else {
        setFormError(error.response?.data?.error || 'Failed to register teacher. Please try again.');
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
      {formError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-600 text-sm mb-4 flex items-center">
          <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd"></path>
          </svg>
          {formError}
        </div>
      )}
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Full Name <span className="text-red-500">*</span>
          </label>
          <Input 
            {...register('full_name', { required: 'Full name is required' })} 
            placeholder="Enter teacher name"
            className={errors.full_name ? "border-red-500 focus:ring-red-500" : ""}
            disabled={isSubmitting}
          />
          {errors.full_name && (
            <p className="text-red-500 text-xs mt-1 flex items-center">
              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd"></path>
              </svg>
              {errors.full_name.message}
            </p>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Email <span className="text-red-500">*</span>
          </label>
          <Input 
            {...register('email', { 
              required: 'Email is required',
              pattern: {
                value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                message: "Invalid email address"
              }
            })} 
            type="email" 
            placeholder="teacher@school.edu"
            className={errors.email ? "border-red-500 focus:ring-red-500" : ""}
            disabled={isSubmitting}
          />
          {errors.email && (
            <p className="text-red-500 text-xs mt-1 flex items-center">
              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd"></path>
              </svg>
              {errors.email.message}
            </p>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input 
              {...register('phone')} 
              placeholder="+1 (555) 123-4567"
              className="pl-10"
              disabled={isSubmitting}
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
          <div className="relative">
            <GraduationCap className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input 
              {...register('department')} 
              placeholder="e.g., Mathematics"
              className="pl-10"
              disabled={isSubmitting}
            />
          </div>
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
          <div className="flex items-center space-x-4 bg-gray-50 p-3 rounded-md border border-gray-200">
            <label className="flex items-center cursor-pointer">
              <input 
                type="radio" 
                {...register('role')} 
                value="teacher" 
                defaultChecked 
                className="h-4 w-4 text-blue-600"
                disabled={isSubmitting}
              />
              <span className="ml-2 text-sm">Teacher</span>
            </label>
            <label className="flex items-center cursor-pointer">
              <input 
                type="radio" 
                {...register('role')} 
                value="headteacher" 
                className="h-4 w-4 text-blue-600"
                disabled={isSubmitting}
              />
              <span className="ml-2 text-sm">Head Teacher</span>
            </label>
          </div>
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Password <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Input 
              {...register('password', { 
                required: 'Password is required',
                minLength: {
                  value: 8,
                  message: 'Password must be at least 8 characters'
                }
              })} 
              type={passwordVisible ? "text" : "password"}
              placeholder="Enter a secure password"
              className={errors.password ? "border-red-500 focus:ring-red-500" : ""}
              disabled={isSubmitting}
            />
            <button 
              type="button" 
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500"
              onClick={() => setPasswordVisible(!passwordVisible)}
            >
              {passwordVisible ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
            </button>
          </div>
          
          {password && (
            <div className="mt-2">
              <div className="flex items-center mb-1">
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className={`h-2 rounded-full ${passwordStrength.color}`} style={{ width: `${passwordStrength.strength * 25}%` }}></div>
                </div>
                <span className="ml-2 text-xs">{passwordStrength.text}</span>
              </div>
            </div>
          )}
          
          {errors.password && (
            <p className="text-red-500 text-xs mt-1 flex items-center">
              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd"></path>
              </svg>
              {errors.password.message}
            </p>
          )}
          <p className="text-xs text-gray-500 mt-1">Must be at least 8 characters. Strong passwords include a mix of letters, numbers, and symbols.</p>
        </div>
      </div>
      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary/90">
          {isSubmitting ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Adding...
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 mr-2" />
              Add Teacher
            </>
          )}
        </Button>
      </div>
    </form>
  );
};

const TeacherManagement = () => {
  const [teachers, setTeachers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddingTeacher, setIsAddingTeacher] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('all');
  const { user } = useAuthStore();

  const fetchTeachers = useCallback(async () => {
    setIsLoading(true);
    try {
      const teachersData = await localTeacherService.getTeachersBySchool(user.school_id);
      setTeachers(teachersData);
    } catch (error) {
      console.error('Error fetching teachers:', error);
      toast.error('Failed to fetch teachers. ' + (error.response?.data?.error || ''));
    } finally {
      setIsLoading(false);
    }
  }, [user.school_id]);

  useEffect(() => {
    if (user?.school_id) {
      fetchTeachers();
    }
  }, [user, fetchTeachers]);

  const handleAddTeacher = async (data) => {
    setIsSubmitting(true);
    try {
      await localTeacherService.registerTeacher(data);
      toast.success('Teacher registered successfully!');
      fetchTeachers();
      setIsAddingTeacher(false);
      return true;
    } catch (error) {
      console.error('Error registering teacher:', error);
      const errorMessage = error.response?.data?.error || 'Failed to register teacher.';
      toast.error(errorMessage);
      throw error; // Re-throw to be handled by the form
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApproveTeacher = async (teacherId) => {
    try {
      await localTeacherService.approveTeacher(teacherId);
      toast.success('Teacher approved successfully!');
      fetchTeachers();
    } catch (error) {
      console.error('Error approving teacher:', error);
      toast.error('Failed to approve teacher. ' + (error.response?.data?.error || ''));
    }
  };
  
  const handleDeleteTeacher = async (teacherId, teacherName) => {
    if (confirm(`Are you sure you want to delete teacher ${teacherName}?`)) {
      try {
        await localTeacherService.deleteTeacher(teacherId);
        toast.success('Teacher deleted successfully!');
        fetchTeachers();
      } catch (error) {
        console.error('Error deleting teacher:', error);
        toast.error('Failed to delete teacher. ' + (error.response?.data?.error || ''));
      }
    }
  };
  
  // Filter teachers based on search query and role filter
  const filteredTeachers = teachers.filter(teacher => {
    const matchesSearch = 
      teacher.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
      teacher.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      teacher.department?.toLowerCase().includes(searchQuery.toLowerCase());
      
    const matchesRole = selectedRole === 'all' || teacher.role === selectedRole;
    
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Teacher Management</h1>
        <Dialog open={isAddingTeacher} onOpenChange={setIsAddingTeacher}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Add Teacher</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md lg:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="text-xl">Add New Teacher</DialogTitle>
            </DialogHeader>
            <AddTeacherForm 
              onClose={() => setIsAddingTeacher(false)} 
              onSubmit={handleAddTeacher} 
              schoolId={user?.school_id}
              isSubmitting={isSubmitting} 
            />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Teaching Staff</CardTitle>
          <div className="flex flex-col md:flex-row gap-4 mt-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search teachers..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2 items-center">
              <Filter className="h-4 w-4 text-gray-500" />
              <select 
                className="border rounded-md p-2 text-sm" 
                value={selectedRole} 
                onChange={(e) => setSelectedRole(e.target.value)}
              >
                <option value="all">All Roles</option>
                <option value="teacher">Teachers</option>
                <option value="headteacher">Head Teachers</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col justify-center items-center h-32">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
              <p className="mt-3 text-sm text-gray-600">Loading teachers...</p>
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className="text-center py-12 px-4">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">
                {searchQuery || selectedRole !== 'all' ? 'No matching teachers' : 'No teachers'}
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                {searchQuery || selectedRole !== 'all' 
                  ? 'Try adjusting your search or filter criteria' 
                  : 'Get started by adding a new teacher to your school.'}
              </p>
              <div className="mt-6">
                <Button onClick={() => setIsAddingTeacher(true)} className="inline-flex items-center">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Teacher
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Department</th>
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {filteredTeachers.map((teacher) => (
                    <tr key={teacher.id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/80 to-primary/40 flex items-center justify-center text-white font-medium shadow-sm">
                            {teacher.full_name?.charAt(0).toUpperCase() || 'T'}
                          </div>
                          <div className="ml-3">
                            <div className="font-medium text-gray-900">{teacher.full_name || 'Unnamed'}</div>
                            <div className="text-xs text-gray-500 flex items-center">
                              <span className="font-mono">{teacher.teacher_code}</span>
                              {teacher.approved === false && (
                                <span className="ml-2 inline-flex items-center rounded-full bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                                  New
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        {teacher.email ? (
                          <div className="flex items-center group">
                            <Mail className="h-4 w-4 text-gray-400 mr-2 group-hover:text-blue-500 transition-colors" />
                            <a href={`mailto:${teacher.email}`} className="text-gray-600 group-hover:text-blue-600 transition-colors">
                              {teacher.email}
                            </a>
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">No email</span>
                        )}
                      </td>
                      <td className="p-4">
                        <Badge variant={teacher.role === 'headteacher' ? 'blue' : 'gray'}>
                          {teacher.role === 'headteacher' ? 'Head Teacher' : 'Teacher'}
                        </Badge>
                      </td>
                      <td className="p-4">
                        {teacher.department ? (
                          <span className="inline-flex items-center">
                            <GraduationCap className="h-4 w-4 text-gray-400 mr-2" />
                            {teacher.department}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic">Not specified</span>
                        )}
                      </td>
                      <td className="p-4">
                        {teacher.approved ? (
                          <Badge variant="success" className="flex items-center space-x-1">
                            <Check className="h-3 w-3" />
                            <span>Approved</span>
                          </Badge>
                        ) : (
                          <Badge variant="warning" className="flex items-center space-x-1">
                            <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>Pending</span>
                          </Badge>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex gap-2">
                          {!teacher.approved && (
                            <Button onClick={() => handleApproveTeacher(teacher.id)} size="sm" variant="success" className="bg-green-600 hover:bg-green-700 text-white">
                              <Check className="h-4 w-4 mr-1" /> Approve
                            </Button>
                          )}
                          <Button 
                            onClick={() => handleDeleteTeacher(teacher.id, teacher.full_name)} 
                            size="sm" 
                            variant="destructive" 
                            className="bg-white text-red-600 border border-red-200 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              
              {/* Pagination or Teacher Count */}
              <div className="py-4 px-4 flex items-center justify-between border-t border-gray-200 sm:px-6">
                <div className="text-sm text-gray-700">
                  Showing <span className="font-medium">{filteredTeachers.length}</span> {filteredTeachers.length === 1 ? 'teacher' : 'teachers'}
                  {searchQuery && <span> matching "<span className="italic">{searchQuery}</span>"</span>}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default TeacherManagement;
