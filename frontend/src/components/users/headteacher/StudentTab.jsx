import React, { useState } from 'react';
import { useStudents, useClasses } from '../../../hooks/useDexie';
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
import LocalCSVImporter from '../../../components/shared/LocalCSVImporter';


const StudentTab = () => {
  const { schoolId } = useAuthStore();
  const students = useStudents(schoolId) || [];
  const classes = useClasses(schoolId) || []; // Fetch classes data
  const [searchQuery, setSearchQuery] = useState('');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Create a map for efficient class_id to className lookup
  const classMap = new Map(classes.map(cls => [cls.id, cls.name]));

  const studentsWithClassNames = students.map(student => ({
    ...student,
    className: student.class_id ? classMap.get(student.class_id) || 'N/A' : 'N/A',
  }));

  const filteredStudents = studentsWithClassNames.filter(student =>
    (student.first_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (student.last_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (student.student_code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (student.className || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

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
            <Button onClick={() => setIsImportModalOpen(true)}>Import Students (CSV)</Button>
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

      <LocalCSVImporter
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        dataType="student"
        onImportSuccess={() => {
          setIsImportModalOpen(false);
          // The useStudents hook should automatically re-render with new data
          // if the sync service processes the import_staging_local entry.
          // No explicit re-fetch needed here unless there's a delay in sync.
        }}
      />
    </Card>
  );
};

export default StudentTab;
