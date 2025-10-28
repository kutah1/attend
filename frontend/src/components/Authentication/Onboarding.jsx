import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabaseClient';
import { db } from '../../db';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';
import { Input } from '../ui/Input';
import { Label } from '../ui/Label';

const steps = [
  {
    title: 'Welcome',
    description: 'Let us set up your school attendance system'
  },
  {
    title: 'School Information',
    description: 'Tell us about your school'
  },
  {
    title: 'Setup Admin Account',
    description: 'Create your administrator account'
  },
  {
    title: 'Review & Complete',
    description: 'Review your information and get started'
  }
];

const Onboarding = () => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    schoolName: '',
    schoolSlug: '',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    if (name === 'schoolName') {
      const slug = value.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      setFormData(prev => ({
        ...prev,
        schoolSlug: slug
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            first_name: formData.firstName,
            last_name: formData.lastName,
            role: 'headteacher'
          }
        }
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error('User creation failed.');

      const { data: functionData, error: functionError } = await supabase.functions.invoke('create-school-and-teacher', {
        body: {
          schoolName: formData.schoolName,
          schoolSlug: formData.schoolSlug,
          userId: authData.user.id,
          email: formData.email,
          firstName: formData.firstName,
          lastName: formData.lastName,
        }
      });

      if (functionError) {
        console.error('Edge function invocation error:', functionError);
        throw functionError;
      }

      const { school, teacher } = functionData;

      await db.transaction('rw', db.schools, db.teachers_local, async () => {
        await db.schools.add({
          id: school.id,
          slug: school.slug,
          name: school.name,
          plan_code: school.plan_code,
          is_deleted: false,
          created_at: school.created_at,
          updated_at: school.updated_at,
          secret_key: school.secret_key,
        });

        await db.teachers_local.add({
          id: teacher.id,
          teacher_code: teacher.teacher_code,
          school_id: teacher.school_id,
          first_name: formData.firstName, 
          last_name: formData.lastName,
          email: formData.email,
          role: 'headteacher',
          approved: true,
          is_deleted: false,
          created_at: teacher.created_at,
          updated_at: teacher.updated_at,
        });
      });

      toast.success('Setup completed successfully! Please check your email to verify your account.');
      navigate('/login');
    } catch (error) {
      console.error('Onboarding error:', error);
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return (
          <div className="space-y-4 text-center">
            <h2 className="text-2xl font-bold text-gray-900">Welcome to AttendanceApp</h2>
            <p className="text-gray-600">Let's get your school set up with digital attendance tracking</p>
            <Button 
              onClick={() => setCurrentStep(1)}
              className="w-full"
            >
              Get Started
            </Button>
          </div>
        );

      case 1:
        return (
          <div className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="schoolName">School Name</Label>
              <Input
                id="schoolName"
                type="text"
                name="schoolName"
                value={formData.schoolName}
                onChange={handleInputChange}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="schoolSlug">School URL Identifier</Label>
              <Input
                id="schoolSlug"
                type="text"
                name="schoolSlug"
                value={formData.schoolSlug}
                onChange={handleInputChange}
                readOnly
                className="bg-gray-50"
              />
            </div>
            <Button 
              onClick={() => setCurrentStep(2)}
              className="w-full"
              disabled={!formData.schoolName}
            >
              Continue
            </Button>
          </div>
        );

      case 2:
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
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
            <div className="grid gap-2">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input
                id="confirmPassword"
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                required
              />
            </div>
            <Button 
              onClick={() => setCurrentStep(3)}
              className="w-full"
              disabled={!formData.email || !formData.password || formData.password !== formData.confirmPassword}
            >
              Continue
            </Button>
          </div>
        );

      case 3:
        return (
          <div className="space-y-4">
            <Card className="bg-gray-50 p-4">
              <CardHeader>
                <CardTitle>School Information</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600">{formData.schoolName}</p>
                <p className="text-sm text-gray-500">URL: {formData.schoolSlug}</p>
              </CardContent>

              <CardHeader className="mt-4">
                <CardTitle>Administrator Account</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600">{formData.firstName} {formData.lastName}</p>
                <p className="text-gray-600">{formData.email}</p>
              </CardContent>
            </Card>
            <Button 
              onClick={handleSubmit}
              className="w-full"
              disabled={loading}
            >
              {loading ? 'Setting up...' : 'Complete Setup'}
            </Button>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="py-8 px-4 shadow sm:rounded-lg sm:px-10">
          {/* Progress Indicator */}
          <div className="mb-8">
            <div className="flex justify-between items-center">
              {steps.map((step, index) => (
                <div key={index} className="flex flex-col items-center">
                  <div 
                    className={`w-8 h-8 rounded-full flex items-center justify-center border-2 ${index <= currentStep ? 'border-green-600 text-green-600' : 'border-gray-300 text-gray-300'}`}
                  >
                    {index + 1}
                  </div>
                  <div className="text-xs mt-1 text-gray-500">{step.title}</div>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-medium text-gray-900">{steps[currentStep].title}</h3>
              <p className="text-sm text-gray-500">{steps[currentStep].description}</p>
            </div>
          </div>

          {/* Step Content */}
          {renderStep()}
        </Card>
      </div>
    </div>
  );
}

export default Onboarding;