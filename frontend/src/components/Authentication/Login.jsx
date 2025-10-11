import React, { useState } from 'react';
import { FcGoogle } from "react-icons/fc";
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import useAuthStore from '../../stores/authStore';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Validate credentials
      if (formData.password !== 'demo123') {
        throw new Error('Invalid password');
      }

      let user;
      if (formData.email === 'head@demo.com') {
        user = {
          id: '1',
          name: 'Mr. Johnson',
          email: formData.email,
          role: 'headteacher',
          schoolId: '1',
          profile: {
            title: 'School Headteacher',
            phone: '+1 234-567-8900',
            address: '123 School Street',
            joinDate: '2023-01-01'
          }
        };
      } else if (formData.email === 'teacher@demo.com') {
        user = {
          id: '2',
          name: 'Mrs. Smith',
          email: formData.email,
          role: 'teacher',
          schoolId: '1',
          profile: {
            title: 'Mathematics Teacher',
            phone: '+1 234-567-8901',
            address: '456 Teacher Lane',
            joinDate: '2023-02-15',
            class: '10A',
            subject: 'Mathematics'
          }
        };
      } else {
        throw new Error('Invalid email address');
      }

      login(user);
      toast.success('Logged in successfully');

      // Redirect to appropriate dashboard
      const redirectTo = user.role === 'headteacher' ? '/headteacher' : '/teacher';
      navigate(location.state?.from?.pathname || redirectTo, { replace: true });
    } catch (error) {
      toast.error(error.message || 'Failed to login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative w-full min-h-screen flex justify-center min-w-screen items-center">
      <div className="bg-white p-6 sm:p-10 rounded-2xl shadow-lg w-[90%] sm:w-[450px] mx-auto">
        <div className="mb-6 text-center">
          <h2 className="text-xl font-bold mb-2 text-[#0F172A]">Demo Logins</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-gray-50 p-4 rounded-xl">
            <div className="text-left">
              <p className="font-semibold mb-1">Headteacher:</p>
              <p>Email: head@demo.com</p>
              <p>Password: demo123</p>
            </div>
            <div className="text-left">
              <p className="font-semibold mb-1">Teacher:</p>
              <p>Email: teacher@demo.com</p>
              <p>Password: demo123</p>
            </div>
          </div>
        </div>
        <form onSubmit={handleSubmit} className="text-center">
          <div className="text-left mb-4">
            <label className="font-semibold mb-1 block">Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="border border-gray-300 rounded-2xl p-2 w-full focus:border-[#0cff41] focus:ring-1 focus:ring-[#0cff41] outline-none"
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="text-left mb-4">
            <label className="font-semibold mb-1 block">Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="border border-gray-300 rounded-2xl p-2 w-full focus:border-[#0cff41] focus:ring-1 focus:ring-[#0cff41] outline-none"
              placeholder="Enter your password"
              required
            />
          </div>

          <div className="flex items-center justify-between mb-4">
            <label className="flex items-center text-xs sm:text-sm">
              <input
                type="checkbox"
                name="rememberMe"
                checked={formData.rememberMe}
                onChange={handleChange}
                className="mr-2 accent-[#0cff41]"
              />
              Remember Me
            </label>
            <Link to="/password" className="text-red-600 text-xs sm:text-sm font-semibold hover:text-red-700">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="text-white bg-[#0cff41] w-full rounded-2xl p-3 font-semibold mb-4 hover:bg-[#0bdf39] transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>

          <button
            type="button"
            className="text-[#0F172A] border-[#0cff41] border-2 w-full rounded-2xl font-semibold p-3 flex items-center justify-center gap-3 mb-4 hover:bg-gray-50 transition-colors"
          >
            Sign Up with Google
            <FcGoogle className="text-xl" />
          </button>

          <div className="text-center text-sm">
            Don't have an account?{' '}
            <Link to="/signup" className="text-[#0cff41] font-semibold hover:text-[#0bdf39]">
              Sign Up
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;

