import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import SmartCSVImporter from '../../shared/SmartCSVImporter';
import LocalCSVImporter from '../../shared/LocalCSVImporter';
import { syncService } from '../../../services/syncService';
import useAuthStore from '../../../stores/authStore';

const CsvImportsTab = () => {
  const { schoolId } = useAuthStore();
  const [isStudentImportModalOpen, setIsStudentImportModalOpen] = useState(false);
  const [isClassImportModalOpen, setIsClassImportModalOpen] = useState(false);
  const [isLocalImportModalOpen, setIsLocalImportModalOpen] = useState(false);
  const [isLocalClassImportModalOpen, setIsLocalClassImportModalOpen] = useState(false);
  const [isTeacherImportModalOpen, setIsTeacherImportModalOpen] = useState(false);
  const [isLocalTeacherImportModalOpen, setIsLocalTeacherImportModalOpen] = useState(false);

  const handleImportSuccess = () => {
    syncService.syncAll(schoolId);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>CSV Imports</CardTitle>
        <CardDescription>Import student, class, and teacher data via CSV files.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <h2 className="text-xl font-bold mb-4">Cloud Imports</h2>
        <div className="grid grid-cols-2 gap-4">
          {/* Student Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Students</h3>
            <p className="text-sm text-gray-500">Import new student records or update existing ones.</p>
            <Button onClick={() => setIsLocalImportModalOpen(true)} variant="outline">Import Students CSV</Button>
          </div>

          {/* Class Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Classes</h3>
            <p className="text-sm text-gray-500">Import new class records or update existing ones.</p>
            <Button onClick={() => setIsLocalClassImportModalOpen(true)} variant="outline">Import Classes CSV</Button>
          </div>

          {/* Teacher Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Teachers</h3>
            <p className="text-sm text-gray-500">Import new teacher records or update existing ones.</p>
            <Button onClick={() => setIsLocalTeacherImportModalOpen(true)} variant="outline">Import Teachers CSV</Button>
          </div>
        </div>

        <h2 className="text-xl font-bold mt-8 mb-4">Local Imports</h2>
        <div className="grid grid-cols-2 gap-4">
          {/* Local Student Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Students</h3>
            <p className="text-sm text-gray-500">Import student data directly to local database (e.g., for offline use).</p>
            <Button onClick={() => setIsLocalImportModalOpen(true)} variant="outline">Perform Local Student Import</Button>
          </div>
          {/* Local Class Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Classes</h3>
            <p className="text-sm text-gray-500">Import class data directly to local database (e.g., for offline use).</p>
            <Button onClick={() => setIsLocalClassImportModalOpen(true)} variant="outline">Perform Local Class Import</Button>
          </div>
          {/* Local Teacher Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Teachers</h3>
            <p className="text-sm text-gray-500">Import teacher data directly to local database (e.g., for offline use).</p>
            <Button onClick={() => setIsLocalTeacherImportModalOpen(true)} variant="outline">Perform Local Teacher Import</Button>
          </div>
        </div>

        <SmartCSVImporter
          open={isStudentImportModalOpen}
          onClose={() => setIsStudentImportModalOpen(false)}
          dataType="student"
          onImportSuccess={handleImportSuccess}
        />

        <SmartCSVImporter
          open={isClassImportModalOpen}
          onClose={() => setIsClassImportModalOpen(false)}
          dataType="class"
          onImportSuccess={handleImportSuccess}
        />

        <SmartCSVImporter
          open={isTeacherImportModalOpen}
          onClose={() => setIsTeacherImportModalOpen(false)}
          dataType="teacher"
          onImportSuccess={handleImportSuccess}
        />

        <LocalCSVImporter
          open={isLocalImportModalOpen}
          onClose={() => setIsLocalImportModalOpen(false)}
          dataType="local_student_data" // Renamed for clarity
          onImportSuccess={handleImportSuccess}
        />

        <LocalCSVImporter
          open={isLocalClassImportModalOpen}
          onClose={() => setIsLocalClassImportModalOpen(false)}
          dataType="local_class_data" // New dataType for local class import
          onImportSuccess={handleImportSuccess}
        />

        <LocalCSVImporter
          open={isLocalTeacherImportModalOpen}
          onClose={() => setIsLocalTeacherImportModalOpen(false)}
          dataType="local_teacher_data" // New dataType for local teacher import
          onImportSuccess={handleImportSuccess}
        />
      </CardContent>
    </Card>
  );
};

export default CsvImportsTab;
