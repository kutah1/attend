import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabaseClient';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';
import { Input } from '../ui/Input';
import { Label } from '../ui/Label';

const TeacherOnboarding = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState('initialAccess'); // 'initialAccess' or 'onboardingForm'
  const [verifiedSchoolId, setVerifiedSchoolId] = useState(null);
  const [verifiedTeacherCode, setVerifiedTeacherCode] = useState(null);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    schoolSlug: '',
    teacherCode: '',
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (currentStep === 'initialAccess') {
        const { data, error } = await supabase.functions.invoke('verify-teacher-initial-access', {
          body: {
            schoolSlug: formData.schoolSlug,
            teacherCode: formData.teacherCode,
          },
        });

        if (error) {
          const errorMessage = data?.error || error.message;
          throw new Error(errorMessage);
        }

        setVerifiedSchoolId(data.schoolId);
        setVerifiedTeacherCode(data.teacherCode);
        setCurrentStep('onboardingForm');
        toast.success('Verification successful! Please complete your profile.');

      } else if (currentStep === 'onboardingForm') {
        if (formData.password.length < 8) {
          toast.error('Password must be at least 8 characters long.');
          setLoading(false);
          return;
        }

        const { data, error } = await supabase.functions.invoke('complete-teacher-onboarding', {
          body: {
            schoolId: verifiedSchoolId,
            teacherCode: verifiedTeacherCode,
            email: formData.email,
            password: formData.password,
            firstName: formData.firstName,
            lastName: formData.lastName,
          },
        });

        if (error) {
          const errorMessage = data?.error || error.message;
          throw new Error(errorMessage);
        }

        toast.success('Onboarding complete! Please wait for headteacher approval to log in.');
        navigate('/login');
      }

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
            <CardDescription className="text-gray-600 mt-2">{currentStep === 'initialAccess' ? 'Enter your school code and teacher code to begin.' : 'Complete your profile to request access.'}</CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit} className="space-y-6">
            {currentStep === 'initialAccess' && (
              <>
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
                  <Label htmlFor="teacherCode">Teacher Code</Label>
                  <Input
                    id="teacherCode"
                    type="text"
                    name="teacherCode"
                    value={formData.teacherCode}
                    onChange={handleInputChange}
                    placeholder='e.g., "TCH001"'
                    required
                  />
                </div>
                <div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={loading}
                  >
                    {loading ? 'Verifying...' : 'Verify Access'}
                  </Button>
                </div>
              </>
            )}

            {currentStep === 'onboardingForm' && (
              <>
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
                    {loading ? 'Completing Profile...' : 'Complete Profile'}
                  </Button>
                </div>
              </>
            )}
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