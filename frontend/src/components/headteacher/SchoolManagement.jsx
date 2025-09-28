
import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, School } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { toast } from 'sonner';
import localSchoolService from '../../services/localSchoolService';

const SchoolManagement = () => {
  const [schools, setSchools] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const fetchSchools = useCallback(async () => {
    setIsLoading(true);
    try {
      const schoolsData = await localSchoolService.getAllSchools();
      setSchools(schoolsData);
    } catch {
      toast.error('Failed to fetch schools.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchools();
  }, [fetchSchools]);

  const onSubmit = async (data) => {
    setIsLoading(true);
    try {
      await localSchoolService.createSchool(data);
      toast.success('School created successfully!');
      fetchSchools();
      setIsDialogOpen(false);
      reset();
    } catch {
      toast.error('Failed to create school.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">School Management</h2>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create School
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a New School</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                  School Name
                </label>
                <input
                  {...register('name', { required: 'School name is required' })}
                  type="text"
                  className="block w-full px-3 py-2 mt-1 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                />
                {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>}
              </div>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? 'Creating...' : 'Create School'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Existing Schools</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <p>Loading schools...</p>}
          {!isLoading && schools.length === 0 && <p>No schools found.</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {!isLoading && schools.map((school) => (
              <Card key={school.id}>
                <CardContent className="p-4">
                  <div className="flex items-center">
                    <School className="h-8 w-8 text-blue-600" />
                    <div className="ml-4">
                      <p className="text-lg font-semibold">{school.name}</p>
                      <p className="text-sm text-gray-500">Plan: {school.plan_code}</p>
                    </div>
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

export default SchoolManagement;
