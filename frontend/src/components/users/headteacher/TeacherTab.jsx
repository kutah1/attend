import React, { useState, useEffect, useMemo, useCallback } from 'react';
import useTeacherStore from '../../../stores/teacherStore';
import { syncTeachers } from '../../../components/services/syncService';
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
import { db } from '../../../db';


const TeacherTab = () => {
  const { schoolId } = useAuthStore();
  const { teachers: cloudTeachers, lastSync } = useTeacherStore();
  const [teachersWithPII, setTeachersWithPII] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [teacherToEdit, setTeacherToEdit] = useState(null);

  useEffect(() => {
    const startSync = () => {
      const cleanup = syncTeachers(schoolId);
      return cleanup;
    }
    const cleanup = startSync();
    return () => {
      cleanup();
    };
  }, [schoolId]);

  useEffect(() => {
    const mergePii = async () => {
      if (!cloudTeachers.length) return;

      setLoading(true);
      setError(null);

      try {
        const teachersWithPIIData = await Promise.all(cloudTeachers.map(async (cloudTeacher) => {
          const localTeacher = await db.teachers_local.where('teacher_code').equals(cloudTeacher.teacher_code).first();
          return {
            ...cloudTeacher,
            first_name: localTeacher?.first_name || 'N/A',
            last_name: localTeacher?.last_name || 'N/A',
            email: localTeacher?.email || 'N/A',
          };
        }));

        if (JSON.stringify(teachersWithPIIData) !== JSON.stringify(teachersWithPII)) {
          setTeachersWithPII(teachersWithPIIData);
        }

      } catch (err) {
        setError(err.message);
        console.error('Error merging PII:', err);
      } finally {
        setLoading(false);
      }
    };

    mergePii();
  }, [cloudTeachers, teachersWithPII]);

  const handleTeacherClick = useCallback(async (teacherCode) => {
    try {
      const localTeacher = await db.teachers_local.where('teacher_code').equals(teacherCode).first();
      setSelectedTeacher(localTeacher);
      setIsDetailModalOpen(true);
    } catch (err) {
      console.error('Error fetching local teacher details:', err);
    }
  }, []);

  const handleEditClick = useCallback(async (teacherId) => {
    try {
      const localTeacher = await db.teachers_local.get(teacherId);
      setTeacherToEdit(localTeacher);
      setIsEditModalOpen(true);
    } catch (err) {
      console.error('Error fetching local teacher for edit:', err);
    }
  }, []);

  const handleSaveEdit = async (editedTeacher) => {
    try {
      await db.teachers_local.put({ ...editedTeacher, needs_sync: 1 });
      toast.success('Teacher updated locally. Syncing to cloud...');
    } catch (err) {
      console.error('Error saving teacher locally:', err);
      toast.error('Failed to save teacher changes locally.');
    }
  };

  const filteredTeachers = useMemo(() => teachersWithPII.filter(teacher =>
    (teacher.first_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (teacher.last_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (teacher.email || '').toLowerCase().includes(searchQuery.toLowerCase())
  ), [teachersWithPII, searchQuery]);

  if (loading) return <div>Loading teachers...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Teacher Management (Cloud Data)</CardTitle>
        <CardDescription>View and manage teacher profiles from the cloud.</CardDescription>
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
              <TableHead>Role</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Created At</TableHead>
              <TableHead>Updated At</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTeachers.length > 0 ? (
              filteredTeachers.map((teacher) => (
                <TableRow key={teacher.id} onClick={() => handleTeacherClick(teacher.teacher_code)} className="cursor-pointer hover:bg-gray-100">
                  <TableCell className="font-medium">{teacher.teacher_code}</TableCell>
                  <TableCell>{teacher.first_name}</TableCell>
                  <TableCell>{teacher.last_name}</TableCell>
                  <TableCell>{teacher.email}</TableCell>
                  <TableCell>{teacher.role}</TableCell>
                  <TableCell>{teacher.department || 'N/A'}</TableCell>
                  <TableCell>{new Date(teacher.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>{new Date(teacher.updated_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={(e) => {
                      e.stopPropagation();
                      handleEditClick(teacher.id);
                    }}>Edit</Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={9} className="text-center">
                  No teachers found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

      {isDetailModalOpen && selectedTeacher && (
        <TeacherDetailModal
          teacher={selectedTeacher}
          onClose={() => setIsDetailModalOpen(false)}
        />
      )}

      {isEditModalOpen && teacherToEdit && (
        <TeacherEditModal
          teacher={teacherToEdit}
          onClose={() => setIsEditModalOpen(false)}
          onSave={handleSaveEdit}
        />
      )}

      <LocalCSVImporter
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        dataType="teacher"
        onImportSuccess={() => {
          setIsImportModalOpen(false);
        }}
      />
    </Card>
  );
};

const TeacherDetailModal = ({ teacher, onClose }) => {
  if (!teacher) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
      <div className="bg-white p-6 rounded-lg shadow-lg w-1/3">
        <h2 className="text-xl font-bold mb-4">Teacher Details</h2>
        <p><strong>Teacher Code:</strong> {teacher.teacher_code}</p>
        <p><strong>First Name:</strong> {teacher.first_name}</p>
        <p><strong>Last Name:</strong> {teacher.last_name}</p>
        <p><strong>Email:</strong> {teacher.email}</p>
        <p><strong>Role:</strong> {teacher.role}</p>
        <p><strong>Department:</strong> {teacher.department || 'N/A'}</p>
        <p><strong>Approved:</strong> {teacher.approved ? 'Yes' : 'No'}</p>
        <p><strong>Created At:</strong> {new Date(teacher.created_at).toLocaleDateString()}</p>
        <p><strong>Updated At:</strong> {new Date(teacher.updated_at).toLocaleDateString()}</p>
        <div className="mt-4 flex justify-end">
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  );
};

const TeacherEditModal = ({ teacher, onClose, onSave }) => {
  const [editedTeacher, setEditedTeacher] = useState(teacher);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setEditedTeacher(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    await onSave(editedTeacher);
    onClose();
  };

  if (!teacher) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
      <div className="bg-white p-6 rounded-lg shadow-lg w-1/3">
        <h2 className="text-xl font-bold mb-4">Edit Teacher Details</h2>
        <div className="space-y-2">
          <label className="block">Teacher Code:
            <input type="text" name="teacher_code" value={editedTeacher.teacher_code} onChange={handleChange} className="border p-1 w-full" disabled />
          </label>
          <label className="block">First Name:
            <input type="text" name="first_name" value={editedTeacher.first_name} onChange={handleChange} className="border p-1 w-full" />
          </label>
          <label className="block">Last Name:
            <input type="text" name="last_name" value={editedTeacher.last_name} onChange={handleChange} className="border p-1 w-full" />
          </label>
          <label className="block">Email:
            <input type="email" name="email" value={editedTeacher.email} onChange={handleChange} className="border p-1 w-full" />
          </label>
          <label className="block">Role:
            <input type="text" name="role" value={editedTeacher.role} onChange={handleChange} className="border p-1 w-full" />
          </label>
          <label className="block">Department:
            <input type="text" name="department" value={editedTeacher.department || ''} onChange={handleChange} className="border p-1 w-full" />
          </label>
          <label className="block">Approved:
            <input type="checkbox" name="approved" checked={editedTeacher.approved} onChange={(e) => setEditedTeacher(prev => ({ ...prev, approved: e.target.checked }))} className="ml-2" />
          </label>
        </div>
        <div className="mt-4 flex justify-end space-x-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>Save Changes</Button>
        </div>
      </div>
    </div>
  );
};

export default TeacherTab;
