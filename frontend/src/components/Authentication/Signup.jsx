import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabaseClient';
import { db } from '../../db';


const Signup = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    teacherCode: '',
    schoolId: '',
    department: ''
  });

  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    department: ''
  });

  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const validate = () => {
    const newErrors = {};
    let valid = true;

    const nameRegex = /^[A-Za-z\s'-]{2,30}$/;
    const emailRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/;

    if (!nameRegex.test(formData.firstName)) {
      newErrors.firstName = 'First name must be 2-30 characters, letters, spaces, hyphens and apostrophes only.';
      valid = false;
    }
    if (!nameRegex.test(formData.lastName)) {
      newErrors.lastName = 'Last name must be 2-30 characters, letters, spaces, hyphens and apostrophes only.';
      valid = false;
    }
    if (!emailRegex.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address.';
      valid = false;
    }
    if (!passwordRegex.test(formData.password)) {
      newErrors.password = 'Password must be at least 8 characters with at least one letter and one number.';
      valid = false;
    }
    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.';
      valid = false;
    }
    if (formData.department.length < 2) {
      newErrors.department = 'Department name must be at least 2 characters.';
      valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    try {
      // 1. Create auth account
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            role: 'teacher'
          }
        }
      });

      if (authError) throw authError;

      // 2. Store in local Dexie DB
      await db.teachers_local.add({
        id: authData.user.id,
        teacher_code: formData.teacherCode || authData.user.id,
        school_id: formData.schoolId,
        first_name: formData.firstName,
        last_name: formData.lastName,
        email: formData.email,
        role: 'teacher',
        department: formData.department,
        approved: false,
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        needs_sync: 1,
        local_updated_at: new Date().toISOString(),
        server_updated_at: null
      });

      toast.success('Registration successful! Please wait for admin approval.');
      navigate('/login');
    } catch (error) {
      console.error('Signup error:', error);
      toast.error(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="relative w-full min-w-screen min-h-screen flex justify-center items-center"
    //   style={{ backgroundImage: `url(${Pro})` }}
    >
      {/* Profile image */}


      <div className="bg-white ml-0 p-10 rounded-2xl shadow-lg w-[90%]  sm:w-[750px] mt-0">
        <h1 className="text-3xl font-semibold mb-6 text-center">Create Account</h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex gap-4">
            <div className="flex-1">
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                className="border border-gray-300 rounded-2xl p-3 w-full focus:outline-0"
                placeholder="First Name"
              />
              {errors.firstName && (
                <p className="text-red-500 text-xs mt-1">{errors.firstName}</p>
              )}
            </div>
           
          </div>
 <div className="flex-1">
              <input
                type="text"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                className="border border-gray-300 rounded-2xl p-3 w-full focus:outline-0 "
                placeholder="Last Name"
              />
              {errors.lastName && (
                <p className="text-red-500 text-xs mt-1">{errors.lastName}</p>
              )}
            </div>
          <div>


            <input
              type="text"
              name="tagline"
              value={formData.tagline}
              onChange={handleChange}
              className=" rounded-2xl p-3 w-full focus:outline-0 border border-gray-300"
              placeholder="Department"
            />
            </div>
            {errors.tagline && (
              <p className="text-red-500 text-xs mt-1">{errors.tagline}</p>
            )}

        



          <div>
            <input
              type="text"
              name="timezone"
              value={formData.timezone}
              onChange={handleChange}
              className="border border-gray-300 rounded-2xl p-3 w-full focus:outline-0"
              placeholder="Email"
            />
            {/* {errors.timezone && (
              <p className="text-red-500 text-xs mt-1">{errors.timezone}</p>
            )} */}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="bg-[#0cff41] text-white w-full rounded-2xl p-3 font-semibold mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Signup;





