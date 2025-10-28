import React from 'react';
import { useNavigate } from 'react-router-dom';

const RoleSelection = () => {
  const navigate = useNavigate();

  const handleRoleSelection = (role) => {
    if (role === 'headteacher') {
      navigate('/onboarding');
    } else if (role === 'teacher') {
      navigate('/teacher-signup'); // We will create this route and component next
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-lg text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 mb-4">Welcome to the Attendance App</h1>
        <p className="text-gray-600 mb-8">To get started, please tell us your role.</p>
        
        <div className="space-y-4">
          <button
            onClick={() => handleRoleSelection('headteacher')}
            className="w-full text-left p-4 bg-gray-100 hover:bg-green-100 border-2 border-transparent hover:border-green-500 rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-green-500"
          >
            <h2 className="text-lg font-semibold text-gray-900">I am a Headteacher</h2>
            <p className="text-sm text-gray-500">I need to set up a new school and manage staff.</p>
          </button>
          
          <button
            onClick={() => handleRoleSelection('teacher')}
            className="w-full text-left p-4 bg-gray-100 hover:bg-green-100 border-2 border-transparent hover:border-green-500 rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-green-500"
          >
            <h2 className="text-lg font-semibold text-gray-900">I am a Teacher</h2>
            <p className="text-sm text-gray-500">I need to join an existing school to take attendance.</p>
          </button>
        </div>
      </div>
    </div>
  );
};

export default RoleSelection;
