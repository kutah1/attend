import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, BookOpen, BarChart3 } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { toast } from 'sonner';
import ClassGamificationCharts from '../ClassGamificationCharts';
import localClassService from '../../services/localClassService';
import localSchoolService from '../../services/localSchoolService';

const ClassManagement = () => {
  const [classes, setClasses] = useState([]);
  const [schools, setSchools] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const fetchClasses = useCallback(async (schoolId) => {
    if (!schoolId) return;
    setIsLoading(true);
    try {
      const classesData = await localClassService.getClassesBySchool(schoolId);
      setClasses(classesData);
    } catch {
      toast.error('Failed to fetch classes.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchSchools = useCallback(async () => {
    setIsLoading(true);
    try {
      const schoolsData = await localSchoolService.getAllSchools();
      setSchools(schoolsData);
      if (schoolsData.length > 0) {
        fetchClasses(schoolsData[0].id);
      }
    } catch {
      toast.error('Failed to fetch schools.');
    } finally {
      setIsLoading(false);
    }
  }, [fetchClasses]);

  useEffect(() => {
    fetchSchools();
  }, [fetchSchools]);

  const onSubmit = async (data) => {
    setIsLoading(true);
    try {
      await localClassService.createClass(data);
      toast.success('Class created successfully!');
      fetchClasses(data.school_id);
      setIsDialogOpen(false);
      reset();
    } catch {
      toast.error('Failed to create class.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Class Management</h2>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create Class
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a New Class</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700">Class Name</label>
                <input {...register('name', { required: 'Class name is required' })} type="text" className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-lg" />
                {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>}
              </div>
              <div>
                <label htmlFor="school_id" className="block text-sm font-medium text-gray-700">School</label>
                <select {...register('school_id', { required: 'School is required' })} className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-lg">
                  <option value="">Select a school</option>
                  {schools.map(school => <option key={school.id} value={school.id}>{school.name}</option>)}
                </select>
                {errors.school_id && <p className="mt-1 text-sm text-red-600">{errors.school_id.message}</p>}
              </div>
              <Button type="submit" disabled={isLoading}>{isLoading ? 'Creating...' : 'Create Class'}</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center space-x-4">
        <label htmlFor="schoolSelect" className="block text-sm font-medium text-gray-700">Select School:</label>
        <select id="schoolSelect" onChange={(e) => fetchClasses(e.target.value)} className="block w-full max-w-xs px-3 py-2 mt-1 border border-gray-300 rounded-lg">
          {schools.map(school => <option key={school.id} value={school.id}>{school.name}</option>)}
        </select>
      </div>

      <Card>
        <CardHeader><CardTitle>Existing Classes</CardTitle></CardHeader>
        <CardContent>
          {isLoading && <p>Loading classes...</p>}
          {!isLoading && classes.length === 0 && <p>No classes found for this school.</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {!isLoading && classes.map((klass) => (
              <Card key={klass.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <BookOpen className="h-8 w-8 text-blue-600" />
                      <div className="ml-4">
                        <p className="text-lg font-semibold">{klass.name}</p>
                        <p className="text-sm text-gray-500">Grade: {klass.grade}</p>
                      </div>
                    </div>
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" onClick={() => setSelectedClass(klass.id)}><BarChart3 className="h-4 w-4" /></Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader><DialogTitle>Class Charts</DialogTitle></DialogHeader>
                        <ClassGamificationCharts classId={selectedClass} />
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ClassManagement;