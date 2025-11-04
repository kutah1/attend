import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import SmartCSVImporter from '../../shared/SmartCSVImporter';
import NewLocalStudentImporter from '../../shared/NewLocalStudentImporter';
import NewLocalTeacherImporter from '../../shared/NewLocalTeacherImporter';
import NewLocalClassImporter from '../../shared/NewLocalClassImporter';

const CsvImportsTab = () => {
  const [isStudentImporterOpen, setIsStudentImporterOpen] = useState(false);
  const [isTeacherImporterOpen, setIsTeacherImporterOpen] = useState(false);
  const [isClassImporterOpen, setIsClassImporterOpen] = useState(false);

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
            <Button  variant="outline">Import Students CSV</Button>
          </div>


          {/* Class Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Classes</h3>
            <p className="text-sm text-gray-500">Import new class records or update existing ones.</p>
            <Button  variant="outline">Import Classes CSV</Button>
          </div>

          {/* Teacher Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Teachers</h3>
            <p className="text-sm text-gray-500">Import new teacher records or update existing ones.</p>
            <Button  variant="outline">Import Teachers CSV</Button>
          </div>
        </div>

        <h2 className="text-xl font-bold mt-8 mb-4">Local Imports</h2>
        <div className="grid grid-cols-2 gap-4">
          {/* Local Student Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Students</h3>
            <p className="text-sm text-gray-500">Import student data directly to local database (e.g., for offline use).</p>
            <Button  variant="outline" onClick={() => setIsStudentImporterOpen(true)}>Perform Local Student Import</Button>
          </div>
          {/* Local Class Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Classes</h3>
            <p className="text-sm text-gray-500">Import class data directly to local database (e.g., for offline use).</p>
            <Button  variant="outline" onClick={() => setIsClassImporterOpen(true)}>Perform Local Class Import</Button>
          </div>
          {/* Local Teacher Import */}
          <div className="flex flex-col space-y-2">
            <h3 className="text-lg font-semibold">Teachers</h3>
            <p className="text-sm text-gray-500">Import teacher data directly to local database (e.g., for offline use).</p>
            <Button  variant="outline" onClick={() => setIsTeacherImporterOpen(true)}>Perform Local Teacher Import</Button>
          </div>
        </div>

      </CardContent>
      {isStudentImporterOpen && (
        <NewLocalStudentImporter
          open={isStudentImporterOpen}
          onClose={() => setIsStudentImporterOpen(false)}
          onImportSuccess={() => {
            // Optionally, you can add logic here to refresh data
          }}
        />
      )}
      {isTeacherImporterOpen && (
        <NewLocalTeacherImporter
          open={isTeacherImporterOpen}
          onClose={() => setIsTeacherImporterOpen(false)}
          onImportSuccess={() => {
            // Optionally, you can add logic here to refresh data
          }}
        />
      )}
      {isClassImporterOpen && (
        <NewLocalClassImporter
          open={isClassImporterOpen}
          onClose={() => setIsClassImporterOpen(false)}
          onImportSuccess={() => {
            // Optionally, you can add logic here to refresh data
          }}
        />
      )}
    </Card>
  );
};

export default CsvImportsTab;
