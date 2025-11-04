import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { supabase } from '../../../utils/supabaseClient';
import { db } from '../../../db'; // Import db for local PII
import useAuthStore from '../../../stores/authStore';
import useStudentStore from '../../../stores/studentStore';
import useTeacherStore from '../../../stores/teacherStore';
import useApprovalStore from '../../../stores/approvalStore';
import { syncApprovals } from '../../../components/services/syncService';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../../components/ui/Table';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import * as Dialog from '@radix-ui/react-dialog';
import { Loader2 } from 'lucide-react'; // For loading spinner

const ApprovalTab = ({ classes = [] }) => {
  const { schoolId } = useAuthStore();
  const { pendingTeachers, pendingStudents } = useApprovalStore();
  const [loading, setLoading] = useState(true);
  const [processingIds, setProcessingIds] = useState(new Set());
  const [reviewingItem, setReviewingItem] = useState(null); // Can be teacher or student

  const students = useStudentStore(state => state.students);
  const teachers = useTeacherStore(state => state.teachers);

  useEffect(() => {
    syncApprovals();
  }, [students, teachers]);

  const [pendingTeachersWithPII, setPendingTeachersWithPII] = useState([]);
  const [pendingStudentsWithPII, setPendingStudentsWithPII] = useState([]);

  useEffect(() => {
    const mergePii = async () => {
      setLoading(true);
      const teacherPromises = pendingTeachers.map(async (teacher) => {
        const localTeacher = await db.teachers_local.where('teacher_code').equals(teacher.teacher_code).first();
        return {
          ...teacher,
          type: 'teacher',
          name: `${localTeacher?.first_name || ''} ${localTeacher?.last_name || ''}`.trim(),
          email: localTeacher?.email || 'N/A',
          code: teacher.teacher_code,
          requestedDate: teacher.created_at,
        };
      });

      const studentPromises = pendingStudents.map(async (student) => {
        const localStudent = await db.students_local.where('student_code').equals(student.student_code).first();
        return {
          ...student,
          type: 'student',
          name: `${localStudent?.first_name || ''} ${localStudent?.last_name || ''}`.trim(),
          code: student.student_code,
          requestedDate: student.created_at,
        };
      });

      const [resolvedTeachers, resolvedStudents] = await Promise.all([Promise.all(teacherPromises), Promise.all(studentPromises)]);

      setPendingTeachersWithPII(resolvedTeachers.sort((a, b) => new Date(a.requestedDate) - new Date(b.requestedDate)));
      setPendingStudentsWithPII(resolvedStudents.sort((a, b) => new Date(a.requestedDate) - new Date(b.requestedDate)));

      setLoading(false);
    };

    mergePii();
  }, [pendingTeachers, pendingStudents]);

  const handleOpenDialog = (item) => {
    setReviewingItem(item);
  };

  const handleCloseDialog = () => {
    setReviewingItem(null);
  };

  const handleReject = async (item) => {
    setProcessingIds(prev => new Set(prev).add(item.id));
    try {
      let error;
      if (item.type === 'teacher') {
        ({ error } = await supabase.functions.invoke('reject-teacher', {
          body: { teacher_id: item.id },
        }));
      } else if (item.type === 'student') {
        ({ error } = await supabase.functions.invoke('reject-student', {
          body: { student_id: item.id },
        }));
      }
      if (error) throw error;
      toast.info(`${item.type === 'teacher' ? 'Teacher' : 'Student'} rejected. The list will update after the next sync.`);
      handleCloseDialog();
    } catch (err) {
      toast.error(`Failed to reject ${item.type}: ${err.message}`);
    } finally {
      setProcessingIds(prev => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleApprove = async (item, updates) => {
    setProcessingIds(prev => new Set(prev).add(item.id));
    try {
      let error;
      if (item.type === 'teacher') {
        ({ error } = await supabase.functions.invoke('approve-teacher', {
          body: { teacher_id: item.id, updates },
        }));
      } else if (item.type === 'student') {
        ({ error } = await supabase.functions.invoke('approve-student', {
          body: { student_id: item.id, updates },
        }));
      }
      if (error) throw error;
      toast.success(`${item.type === 'teacher' ? 'Teacher' : 'Student'} approved! The list will update after the next sync.`);
      handleCloseDialog();
    } catch (err) {
      toast.error(`Failed to approve ${item.type}: ${err.message}`);
    } finally {
      setProcessingIds(prev => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-32">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pending Approvals</CardTitle>
      </CardHeader>
      <CardContent>
        <h3 className="text-lg font-medium mb-4">Pending Teachers</h3>
        {pendingTeachersWithPII.length === 0 ? (
          <p className="text-sm text-gray-500">No pending teachers.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Requested Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingTeachersWithPII.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.code}</TableCell>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{item.email}</TableCell>
                  <TableCell>{item.status || 'Pending'}</TableCell>
                  <TableCell>{new Date(item.requestedDate).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenDialog(item)}
                      disabled={processingIds.has(item.id)}
                    >
                      {processingIds.has(item.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Review'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <h3 className="text-lg font-medium mt-8 mb-4">Pending Students</h3>
        {pendingStudentsWithPII.length === 0 ? (
          <p className="text-sm text-gray-500">No pending students.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Class ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Requested Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingStudentsWithPII.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.code}</TableCell>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{item.class_id}</TableCell>
                  <TableCell>{item.status || 'Pending'}</TableCell>
                  <TableCell>{new Date(item.requestedDate).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenDialog(item)}
                      disabled={processingIds.has(item.id)}
                    >
                      {processingIds.has(item.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Review'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {reviewingItem && (
          <ApprovalReviewDialog
            open={!!reviewingItem}
            onClose={handleCloseDialog}
            item={reviewingItem}
            classes={classes}
            onApprove={handleApprove}
            onReject={handleReject}
            isProcessing={processingIds.has(reviewingItem.id)}
          />
        )}
      </CardContent>
    </Card>
  );
};

function ApprovalReviewDialog({ open, onClose, item, classes, onApprove, onReject, isProcessing }) {
  const [department, setDepartment] = useState(item.department || '');
  const [selectedClassId, setSelectedClassId] = useState(item.class_id || '');

  const handleSubmit = () => {
    const updates = {};
    if (item.type === 'teacher') {
      if (department) updates.department = department;
      onApprove(item, updates);
    } else if (item.type === 'student') {
      if (selectedClassId) updates.class_id = selectedClassId;
      updates.status = 'enrolled'; // Set status to enrolled on approval
      onApprove(item, updates);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-black/50 data-[state=open]:animate-overlayShow fixed inset-0" />
        <Dialog.Content className="data-[state=open]:animate-contentShow fixed top-[50%] left-[50%] max-h-[85vh] w-[90vw] max-w-[500px] translate-x-[-50%] translate-y-[-50%] rounded-[6px] bg-white p-[25px] shadow-[hsl(206_22%_7%_/_35%)_0px_10px_38px_-10px,_hsl(206_22%_7%_/_20%)_0px_10px_20px_-15px] focus:outline-none">
          <Dialog.Title className="text-mauve12 m-0 text-[17px] font-medium">Review {item.type === 'teacher' ? 'Teacher' : 'Student'}: {item.name}</Dialog.Title>
          <Dialog.Description className="text-mauve11 mt-[10px] mb-5 text-[15px] leading-normal">
            Review the details and approve or reject this request.
          </Dialog.Description>

          <div className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="code">{item.type === 'teacher' ? 'Teacher Code' : 'Student Code'}</Label>
              <Input id="code" value={item.code} readOnly />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" value={item.name} readOnly />
            </div>

            {item.type === 'teacher' && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" value={item.email} readOnly />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="department">Department</Label>
                  <Input
                    id="department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Enter department"
                  />
                </div>
              </>
            )}

            {item.type === 'student' && (
              <div className="grid gap-2">
                <Label htmlFor="class">Assign Class</Label>
                <select
                  id="class"
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="border p-2 rounded-md"
                >
                  <option value="">Select a class</option>
                  {classes.map(cls => (
                    <option key={cls.id} value={cls.id}>{cls.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="mt-[25px] flex justify-end gap-2">
            <Button
              variant="destructive"
              onClick={() => onReject(item)}
              disabled={isProcessing}
            >
              {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Reject'}
            </Button>
            <Button variant="outline" onClick={onClose} disabled={isProcessing}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={isProcessing || (item.type === 'student' && !selectedClassId)}
            >
              {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save & Approve'}
            </Button>
          </div>

          <Dialog.Close asChild>
            <button
              className="text-mauve12 hover:bg-mauve4 focus:shadow-mauve7 absolute top-[10px] right-[10px] inline-flex h-[25px] w-[25px] appearance-none items-center justify-center rounded-full focus:shadow-[0_0_0_2px] focus:outline-none"
              aria-label="Close"
            >
              {/* Close Icon */}
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default ApprovalTab;
