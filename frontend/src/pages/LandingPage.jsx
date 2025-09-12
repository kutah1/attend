import React from 'react';
import { Link } from 'react-router-dom';
import { FiLogIn, FiBarChart2, FiUser } from 'react-icons/fi';

const FeatureCard = ({ icon, title, description, linkTo }) => (
    <Link to={linkTo} className="block p-6 bg-white rounded-lg shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-300">
        <div className="flex items-center justify-center w-12 h-12 mb-4 bg-indigo-100 rounded-full">
            {icon}
        </div>
        <h3 className="mb-2 text-xl font-bold text-gray-800">{title}</h3>
        <p className="text-gray-600">{description}</p>
    </Link>
);

const LandingPage = () => {
    return (
        <div className="min-h-screen bg-gray-50">
            <header className="bg-white shadow-sm">
                <div className="container mx-auto px-6 py-4 flex justify-between items-center">
                    <h1 className="text-2xl font-bold text-indigo-600">Attendance System</h1>
                    <Link to="/login" className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors">
                        <FiLogIn className="mr-2" />
                        Login
                    </Link>
                </div>
            </header>

            <main className="container mx-auto px-6 py-16 text-center">
                <h2 className="text-4xl font-extrabold text-gray-900 sm:text-5xl md:text-6xl">
                    Streamline Your School's Attendance
                </h2>
                <p className="mt-4 max-w-2xl mx-auto text-xl text-gray-500">
                    An integrated, real-time solution for tracking student attendance, generating reports, and ensuring data privacy.
                </p>

                <div className="mt-12 grid gap-8 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto">
                    <FeatureCard
                        icon={<FiUser className="w-6 h-6 text-indigo-600" />}
                        title="Teacher Dashboard"
                        description="Easily mark attendance, view class rosters, and manage daily records."
                        linkTo="/teacher-dashboard"
                    />
                    <FeatureCard
                        icon={<FiBarChart2 className="w-6 h-6 text-indigo-600" />}
                        title="Headteacher Dashboard"
                        description="Access school-wide analytics, generate reports, and oversee attendance trends."
                        linkTo="/headteacher-dashboard"
                    />
                    <FeatureCard
                        icon={<FiLogIn className="w-6 h-6 text-indigo-600" />}
                        title="Secure Portal"
                        description="Login to access your dedicated dashboard and manage your responsibilities."
                        linkTo="/login"
                    />
                </div>
            </main>

            <footer className="bg-white mt-16">
                <div className="container mx-auto px-6 py-4 text-center text-gray-500">
                    <p>&copy; {new Date().getFullYear()} Attendance System. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
};

export default LandingPage;