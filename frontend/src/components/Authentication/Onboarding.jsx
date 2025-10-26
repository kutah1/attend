import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabaseClient';
import { db } from '../../db';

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

export default function Onboarding() {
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

    // Auto-generate slug from school name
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
      // 1. Create the user account first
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

      // 2. Call an Edge Function to create the school and teacher records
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

      // 3. Store in local Dexie DB
      await db.transaction('rw', db.schools, db.teachers_local, async () => {
        // Store school in local DB
        await db.schools.add({
          id: school.id,
          slug: school.slug,
          name: school.name,
          plan_code: school.plan_code,
          is_deleted: false,
          created_at: school.created_at,
          updated_at: school.updated_at,
          secret_key: school.secret_key, // Ensure this is handled securely
        });

        // Store teacher in local DB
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
            <button 
              onClick={() => setCurrentStep(1)}
              className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition duration-200"
            >
              Get Started
            </button>
          </div>
        );

      case 1:
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">School Name</label>
              <input
                type="text"
                name="schoolName"
                value={formData.schoolName}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">School URL Identifier</label>
              <input
                type="text"
                name="schoolSlug"
                value={formData.schoolSlug}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 bg-gray-50"
                required
                readOnly
              />
            </div>
            <button 
              onClick={() => setCurrentStep(2)}
              className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition duration-200"
              disabled={!formData.schoolName}
            >
              Continue
            </button>
          </div>
        );

      case 2:
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">First Name</label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleInputChange}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Last Name</label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleInputChange}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Email</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Password</label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Confirm Password</label>
              <input
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500"
                required
              />
            </div>
            <button 
              onClick={() => setCurrentStep(3)}
              className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition duration-200"
              disabled={!formData.email || !formData.password || formData.password !== formData.confirmPassword}
            >
              Continue
            </button>
          </div>
        );

      case 3:
        return (
          <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="font-medium text-gray-900">School Information</h3>
              <p className="text-gray-600">{formData.schoolName}</p>
              <p className="text-sm text-gray-500">URL: {formData.schoolSlug}</p>

              <h3 className="font-medium text-gray-900 mt-4">Administrator Account</h3>
              <p className="text-gray-600">{formData.firstName} {formData.lastName}</p>
              <p className="text-gray-600">{formData.email}</p>
            </div>
            <button 
              onClick={handleSubmit}
              className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition duration-200"
              disabled={loading}
            >
              {loading ? 'Setting up...' : 'Complete Setup'}
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          {/* Progress Indicator */}
          <div className="mb-8">
            <div className="flex justify-between items-center">
              {steps.map((step, index) => (
                <div key={index} className="flex flex-col items-center">
                  <div 
                    className={`w-8 h-8 rounded-full flex items-center justify-center border-2 ${
                      index <= currentStep 
                        ? 'border-green-600 text-green-600' 
                        : 'border-gray-300 text-gray-300'
                    }`}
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
        </div>
      </div>
    </div>
  );
}