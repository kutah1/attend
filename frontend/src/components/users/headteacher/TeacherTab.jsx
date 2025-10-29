import React, { useState } from 'react';
import { useTeachers } from '../../../hooks/useDexie';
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


const TeacherTab = () => {
  const { schoolId } = useAuthStore();
  // We filter out the unapproved teachers, as they are handled in the ApprovalTab
  const teachers = (useTeachers(schoolId) || []).filter(t => t.approved);
  const [searchQuery, setSearchQuery] = useState('');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const filteredTeachers = teachers.filter(teacher =>
    (teacher.first_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (teacher.last_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (teacher.email || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Teacher Management</CardTitle>
        <CardDescription>Add, edit, and manage teacher profiles.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-between items-center">
          <input
            type="text"
            placeholder="Search teachers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-sm border border-slate-200 rounded-md px-3 py-2 text-sm"
          />
          <div className="space-x-2">
            <Button onClick={() => setIsImportModalOpen(true)}>Import Teachers (CSV)</Button>
            <Button>Add Teacher</Button>
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Teacher Code</TableHead>
              <TableHead>First Name</TableHead>
              <TableHead>Last Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Department</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTeachers.length > 0 ? (
              filteredTeachers.map((teacher) => (
                <TableRow key={teacher.id}>
                  <TableCell className="font-medium">{teacher.teacher_code}</TableCell>
                  <TableCell>{teacher.first_name}</TableCell>
                  <TableCell>{teacher.last_name}</TableCell>
                  <TableCell>{teacher.email}</TableCell>
                  <TableCell>{teacher.department || 'N/A'}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm">Edit</Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="text-center">
                  No teachers found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

      <LocalCSVImporter
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        dataType="teacher"
        onImportSuccess={() => {
          setIsImportModalOpen(false);
          // The useTeachers hook should automatically re-render with new data
          // if the sync service processes the import_staging_local entry.
          // No explicit re-fetch needed here unless there's a delay in sync.
        }}
      />
    </Card>
  );
};

export default TeacherTab;
