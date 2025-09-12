import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Login = () => {
  const navigate = useNavigate();
  const { login, isAuthenticated, user, isLoading, error: authError } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [formError, setFormError] = useState('');

  // Redirect if already authenticated
  if (isAuthenticated) {
    const destination = user?.role === 'headteacher' ? '/headteacher' : user?.role === 'teacher' ? '/teacher' : '/dashboard';
    return <Navigate to={destination} replace />;
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (formError) setFormError(''); // Clear form-specific error when user types
  };

  const validateForm = () => {
    if (!formData.email || !formData.password) {
      setFormError('Please fill in all fields');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setFormError('Please enter a valid email address');
      return false;
    }
    if (formData.password.length < 3) {
      setFormError('Password must be at least 3 characters long');
      return false;
    }
    setFormError('');
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      return;
    }

    const result = await login(formData);
    
    if (result && result.success) {
      // The AuthProvider will cause a re-render, and the navigation
      // at the top of the component will handle the redirect.
    }
    // Errors are now handled by the `authError` from the context
  };

  const displayError = formError || authError;

  return (
    <div className='text-center plus-jakarta-sans from-[#0F172A] via-[#0F172A] to-[#FF790C] bg-gradient-to-br flex min-h-screen justify-center p-10 h-full'>
      <div>
        <div>
          <h1 className='text-3xl text-white'>LOGIN</h1>
          <h2 className='text-white pb-3'>Your all in one digital secure attendance app</h2>
        </div>

        <div className='bg-white p-10 w-[550px] rounded-2xl items-center text-center place-items-center flex justify-center'>
          <div>
            <div className='text-sm'>
              <h1 className='text-3xl text-center font-semibold text-[#0F172A]'>
                Get Started!
              </h1>
              <p>
                Sign in to access the attendance management system
              </p>
            </div>

            {/* Demo credentials info */}
            <div className='bg-gray-100 p-3 rounded-lg mt-4 text-xs'>
              <p className='font-semibold'>Demo Accounts:</p>
              <p>Headteacher: headteacher@school.edu / admin123</p>
              <p>Teacher: teacher@school.edu / teacher123</p>
              <p>Physics Teacher: physics.teacher@school.edu / physics123</p>
            </div>

            <form onSubmit={handleSubmit}>
              {displayError && (
                <div className='bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mt-4 flex items-center'>
                  <span className="mr-2">⚠️</span>
                  {displayError}
                </div>
              )}

              <div className='mt-5'>
                <label htmlFor="email" className='text-left m-3 block font-medium text-gray-700'>
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className='border border-gray-300 rounded-2xl p-3 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                  placeholder='Enter your email'
                  disabled={isLoading}
                  required
                />
              </div>

              <div className='mt-4'>
                <label htmlFor="password" className='text-left m-3 block font-medium text-gray-700'>
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  className='border border-gray-300 rounded-2xl p-3 w-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                  placeholder='Enter your password'
                  disabled={isLoading}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className='text-white bg-[#FF790C] hover:bg-[#e6760b] px-4 w-full rounded-2xl p-3 mt-6 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center'
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Signing In...
                  </>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;