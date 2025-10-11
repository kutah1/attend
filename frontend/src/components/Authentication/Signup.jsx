import React from 'react'
import { Link } from 'react-router-dom';
import  { useState } from 'react';


const Signup = () => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    tagline: '',
    language: '',
    // timezone: ''
  });

  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    tagline: '',
    language: '',
    // timezone: ''
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const validate = () => {
    const newErrors = {};
    let valid = true;

    const nameRegex = /^[A-Za-z]+$/;
    const taglineRegex = /^.{5,}$/;
    const languageRegex = /^[A-Za-z\s]+$/;
    // const timezoneRegex = /^(GMT[+-]\d{1,2}|UTC[+-]\d{1,2}|[A-Za-z]+\/[A-Za-z_]+)$/;

    if (!nameRegex.test(formData.firstName)) {
      newErrors.firstName = 'First name must contain only letters.';
      valid = false;
    }
    if (!nameRegex.test(formData.lastName)) {
      newErrors.lastName = 'Last name must contain only letters.';
      valid = false;
    }
    if (!taglineRegex.test(formData.tagline)) {
      newErrors.tagline = 'Department must be at least 5 characters long.';
      valid = false;
    }
    if (!languageRegex.test(formData.language)) {
      newErrors.language = 'Language must contain only letters and spaces.';
      valid = false;
    }
    // if (!timezoneRegex.test(formData.timezone)) {
    //   newErrors.timezone = 'Enter a valid timezone (e.g., GMT+0, UTC-5, Africa/Accra).';
    //   valid = false;
    // }

    setErrors(newErrors);
    return valid;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      console.log('Profile data saved:', formData);
      // Continue submission logic here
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

         <Link to='/head'>
          <button
            type="submit"
            className="bg-[#0cff41] text-white w-full rounded-2xl p-3 font-semibold mt-4"
          >
            Save
          </button>
          </Link>
        </form>
      </div>
    </div>
  );
};

export default Signup;





