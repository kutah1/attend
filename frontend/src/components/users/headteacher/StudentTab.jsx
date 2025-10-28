import React, { useState } from 'react';
import { useStudents } from '../../../hooks/useDexie';
import useAuthStore from '../../../stores/authStore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../../components/ui/Table';
import SmartCSVImporter from '../../shared/SmartCSVImporter';

const StudentTab = () => {
  const { schoolId } = useAuthStore();
  const students = useStudents(schoolId) || [];
  const [searchQuery, setSearchQuery] = useState('');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const filteredStudents = students.filter(student =>
    (student.first_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (student.last_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (student.student_code || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleImportSuccess = () => {
    // Trigger a sync after successful import to pull new data
    syncService.syncAll(schoolId);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Student Management</CardTitle>
        <CardDescription>Add, edit, and manage student profiles.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-between items-center">
          <input
            type="text"
            placeholder="Search students..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-sm border border-slate-200 rounded-md px-3 py-2 text-sm"
          />
          <div className="space-x-2">
            <Button onClick={() => setIsImportModalOpen(true)} variant="outline">Import Students</Button>
            <Button>Add Student</Button>
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student Code</TableHead>
              <TableHead>First Name</TableHead>
              <TableHead>Last Name</TableHead>
              <TableHead>Class</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredStudents.length > 0 ? (
              filteredStudents.map((student) => (
                <TableRow key={student.id}>
                  <TableCell className="font-medium">{student.student_code}</TableCell>
                  <TableCell>{student.first_name}</TableCell>
                  <TableCell>{student.last_name}</TableCell>
                  <TableCell>{student.className}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm">Edit</Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="text-center">
                  No students found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

      <SmartCSVImporter
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        dataType="student"
        onImportSuccess={handleImportSuccess}
      />
    </Card>
  );
};

export default StudentTab;
