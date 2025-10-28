import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabaseClient';
import { db } from '../../db';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';
import { Input } from '../ui/Input';
import { Label } from '../ui/Label';

const TeacherOnboarding = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    schoolSlug: '', // The school code/slug
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (formData.password.length < 8) {
      toast.error('Password must be at least 8 characters long.');
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('request-teacher-join', {
        body: {
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email,
          password: formData.password,
          schoolSlug: formData.schoolSlug,
        },
      });

      if (error) {
        const errorMessage = data?.error || error.message;
        throw new Error(errorMessage);
      }

      // Save the teacher's profile locally after successful request
      await db.teachers_local.add({
        id: crypto.randomUUID(), // Local ID, will be updated by sync with server ID
        teacher_code: '', // Will be updated by sync
        school_id: '', // Will be updated by sync
        user_id: '', // Will be updated by sync
        first_name: formData.firstName,
        last_name: formData.lastName,
        email: formData.email,
        role: 'teacher',
        approved: false,
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        needs_sync: 0, // This record is a local placeholder, not needing to be pushed
        local_updated_at: new Date().toISOString(),
        server_updated_at: null
      });

      toast.success('Registration request sent! Please wait for headteacher approval.');
      navigate('/login');

    } catch (error) {
      console.error('Onboarding error:', error);
      toast.error(error.message || 'An unknown error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <CardHeader className="mb-8 text-center">
            <CardTitle className="text-2xl font-bold text-gray-900">Join Your School</CardTitle>
            <CardDescription className="text-gray-600 mt-2">Enter your details and your school's code to request access.</CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleInputChange}
                  required
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="schoolSlug">School Code</Label>
              <Input
                id="schoolSlug"
                type="text"
                name="schoolSlug"
                value={formData.schoolSlug}
                onChange={handleInputChange}
                placeholder='e.g., "greenwood-high"'
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                required
              />
            </div>

            <div>
              <Button
                type="submit"
                className="w-full"
                disabled={loading}
              >
                {loading ? 'Submitting Request...' : 'Request to Join'}
              </Button>
            </div>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Already have an account? {' '}
            <Link to="/login" className="font-medium text-green-600 hover:text-green-500">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
};

export default TeacherOnboarding;