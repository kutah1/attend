import React, { useState } from 'react';
import NavBar from './components/HomePage/NavBar';
import Dashboard from './components/Dashboard/Dashboard';
import Attendance from './components/teacher/Attendance';
import Reports from './components/Reports/Reports';
import Student from './components/student/Student';

const MainApp = () => {
    const [activeComponent, setActiveComponent] = useState('Students');

    const renderComponent = () => {
        switch (activeComponent) {
            case 'Dashboard':
                return <Dashboard />;
            case 'Students':
                return <Student />;
            case 'Attendance':
                return <Attendance />;
            case 'Reports':
                return <Reports />;
            default:
                return <Dashboard />;
        }
    };

    return (
        <div className="flex flex-col h-screen">
            <NavBar setActiveComponent={setActiveComponent} />
            <main className="flex-grow p-4 overflow-auto bg-gray-100">
                {renderComponent()}
            </main>
        </div>
    );
};

export default MainApp;