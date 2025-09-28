
import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Users, Plus, Search, Filter, Edit3, Trash2, Mail, Phone, MapPin, Calendar, GraduationCap, TrendingUp, Eye, X, Check, AlertCircle, Settings } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { useAuthStore } from '../../store/authStore';
import { toast } from 'sonner';
import localStudentService from '../../services/localStudentService';
import localClassService from '../../services/localClassService';

const AddStudentForm = ({ onClose, onSubmit, classes, isSubmitting }) => {
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm();
  const [formError, setFormError] = useState(null);

  const handleFormSubmit = async (data) => {
    setFormError(null);
    try {
      await onSubmit(data);
      reset();
    } catch (error) {
      // Handle API errors and map them to form fields
      if (error.response?.data?.field) {
        setError(error.response.data.field, { 
          type: 'manual', 
          message: error.response.data.error 
        });
      } else {
        setFormError(error.response?.data?.error || 'Failed to add student. Please try again.');
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
      {formError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-600 text-sm mb-4 flex items-center">
          <AlertCircle className="h-4 w-4 mr-2" />
          {formError}
        </div>
      )}
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            First Name <span className="text-red-500">*</span>
          </label>
          <Input 
            {...register('first_name', { 
              required: 'First name is required',
              minLength: { value: 2, message: 'First name must be at least 2 characters' }
            })} 
            placeholder="Enter first name"
            className={errors.first_name ? "border-red-500 focus:ring-red-500" : ""} 
            disabled={isSubmitting}
          />
          {errors.first_name && (
            <p className="text-red-500 text-xs mt-1 flex items-center">
              <AlertCircle className="h-3 w-3 mr-1" />
              {errors.first_name.message}
            </p>
          )}
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Last Name <span className="text-red-500">*</span>
          </label>
          <Input 
            {...register('last_name', { 
              required: 'Last name is required',
              minLength: { value: 2, message: 'Last name must be at least 2 characters' }
            })} 
            placeholder="Enter last name"
            className={errors.last_name ? "border-red-500 focus:ring-red-500" : ""}
            disabled={isSubmitting}
          />
          {errors.last_name && (
            <p className="text-red-500 text-xs mt-1 flex items-center">
              <AlertCircle className="h-3 w-3 mr-1" />
              {errors.last_name.message}
            </p>
          )}
        </div>
        
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Class <span className="text-red-500">*</span>
          </label>
          <select 
            {...register('class_id', { required: 'Class is required' })} 
            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              errors.class_id ? "border-red-500 focus:ring-red-500" : "border-gray-300"
            }`}
            disabled={isSubmitting}
          >
            <option value="">Select Class</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {errors.class_id && (
            <p className="text-red-500 text-xs mt-1 flex items-center">
              <AlertCircle className="h-3 w-3 mr-1" />
              {errors.class_id.message}
            </p>
          )}
        </div>
        
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Date of Birth
          </label>
          <Input 
            type="date" 
            {...register('date_of_birth')} 
            className={errors.date_of_birth ? "border-red-500 focus:ring-red-500" : ""}
            disabled={isSubmitting}
          />
          {errors.date_of_birth && (
            <p className="text-red-500 text-xs mt-1 flex items-center">
              <AlertCircle className="h-3 w-3 mr-1" />
              {errors.date_of_birth.message}
            </p>
          )}
          <p className="text-xs text-gray-500 mt-1">Optional</p>
        </div>
      </div>
      
      <div className="flex justify-end space-x-3 pt-4">
        <Button 
          type="button" 
          variant="outline" 
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button 
          type="submit"
          disabled={isSubmitting}
        >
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
              Add Student
            </>
          )}
        </Button>
      </div>
    </form>
  );
};

const StudentManagement = () => {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [selectedClass, setSelectedClass] = useState('');
  const { user } = useAuthStore();

  const fetchClasses = useCallback(async () => {
    setIsLoading(true);
    try {
      const classesData = await localClassService.getClassesBySchool(user.school_id);
      setClasses(classesData);
      if (classesData.length > 0) {
        setSelectedClass(classesData[0].id);
      }
    } catch {
      toast.error('Failed to fetch classes.');
    } finally {
      setIsLoading(false);
    }
  }, [user.school_id]);

  const fetchStudents = useCallback(async () => {
    setIsLoading(true);
    try {
      const studentsData = await localStudentService.getStudentsByClass(selectedClass);
      setStudents(studentsData);
    } catch {
      toast.error('Failed to fetch students.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedClass]);

  useEffect(() => {
    if (user?.school_id) {
      fetchClasses();
    }
  }, [user, fetchClasses]);

  useEffect(() => {
    if (selectedClass) {
      fetchStudents();
    }
  }, [selectedClass, fetchStudents]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const handleAddStudent = async (data) => {
    setIsSubmitting(true);
    try {
      await localStudentService.addStudent({ 
        ...data, 
        school_id: user.school_id 
      });
      
      toast.success('Student added successfully!');
      fetchStudents();
      setIsAddingStudent(false);
      return true;
    } catch (error) {
      console.error('Error adding student:', error);
      const errorMessage = error.response?.data?.error || 'Failed to add student.';
      
      if (!error.response?.data?.field) {
        // Only show toast if it's not a field-specific error (which is shown in the form)
        toast.error(errorMessage);
      }
      
      throw error; // Re-throw to be handled by the form
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Student Management</h1>
        <Dialog open={isAddingStudent} onOpenChange={setIsAddingStudent}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Add Student</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add New Student</DialogTitle></DialogHeader>
            <AddStudentForm 
              onClose={() => setIsAddingStudent(false)} 
              onSubmit={handleAddStudent} 
              classes={classes} 
              isSubmitting={isSubmitting}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center space-x-4">
        <label htmlFor="classSelect" className="block text-sm font-medium text-gray-700">Select Class:</label>
        <select
          id="classSelect"
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="block w-full max-w-xs px-3 py-2 mt-1 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        >
          {classes.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Students</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col justify-center items-center h-32">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
              <p className="mt-3 text-sm text-gray-600">Loading students...</p>
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-12 px-4">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">No students</h3>
              <p className="mt-1 text-sm text-gray-500">
                Get started by adding a new student to this class.
              </p>
              <div className="mt-6">
                <Button onClick={() => setIsAddingStudent(true)} className="inline-flex items-center">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Student
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student Code</th>
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Class</th>
                    <th className="p-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {students.map((student) => (
                    <tr key={student.id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-500/70 to-purple-500/70 flex items-center justify-center text-white font-medium shadow-sm">
                            {student.first_name?.charAt(0).toUpperCase() || 'S'}
                          </div>
                          <div className="ml-3">
                            <div className="font-medium text-gray-900">{student.first_name} {student.last_name}</div>
                            {student.date_of_birth && (
                              <div className="text-xs text-gray-500 flex items-center">
                                <Calendar className="h-3 w-3 mr-1" />
                                {new Date(student.date_of_birth).toLocaleDateString()}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="font-mono text-sm text-gray-700">{student.student_code}</span>
                      </td>
                      <td className="p-4">
                        {classes.find(c => c.id === student.class_id)?.name || '-'}
                      </td>
                      <td className="p-4">
                        <div className="flex space-x-2">
                          <Button variant="ghost" size="sm" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50">
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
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
              
              {/* Student Count */}
              <div className="py-4 px-4 flex items-center justify-between border-t border-gray-200">
                <div className="text-sm text-gray-700">
                  Showing <span className="font-medium">{students.length}</span> {students.length === 1 ? 'student' : 'students'}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StudentManagement;
