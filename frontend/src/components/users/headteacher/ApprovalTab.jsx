import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { supabase } from '../../../utils/supabaseClient';
import useAuthStore from '../../../stores/authStore';
import { useTeachers } from '../../../hooks/useDexie';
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
  const allTeachers = useTeachers(schoolId);
  const [loading, setLoading] = useState(true);
  const [processingIds, setProcessingIds] = useState(new Set());
  const [editingTeacher, setEditingTeacher] = useState(null);

  useEffect(() => {
    if (allTeachers !== undefined) {
      setLoading(false);
    }
  }, [allTeachers]);

  const pendingTeachers = allTeachers?.filter(teacher => !teacher.approved) || [];

  const handleOpenDialog = (teacher) => {
    setEditingTeacher(teacher);
  };

  const handleCloseDialog = () => {
    setEditingTeacher(null);
  };

  const handleReject = async (teacherId) => {
    setProcessingIds(prev => new Set(prev).add(teacherId));
    try {
      const { error } = await supabase.functions.invoke('reject-teacher', {
        body: { teacher_id: teacherId },
      });
      if (error) throw error;
      toast.info('Teacher rejected. The list will update after the next sync.');
      handleCloseDialog();
    } catch (err) {
      toast.error(`Failed to reject teacher: ${err.message}`);
    } finally {
      setProcessingIds(prev => {
        const next = new Set(prev);
        next.delete(teacherId);
        return next;
      });
    }
  };

  const handleApprove = async (teacherId, updates) => {
    setProcessingIds(prev => new Set(prev).add(teacherId));
    try {
      const { error } = await supabase.functions.invoke('approve-teacher', {
        body: { teacher_id: teacherId, updates },
      });
      if (error) throw error;
      toast.success('Teacher approved! The list will update after the next sync.');
      handleCloseDialog();
    } catch (err) {
      toast.error(`Failed to approve teacher: ${err.message}`);
    } finally {
      setProcessingIds(prev => {
        const next = new Set(prev);
        next.delete(teacherId);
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
        <CardTitle>Pending Teacher Approvals</CardTitle>
      </CardHeader>
      <CardContent>
        {pendingTeachers.length === 0 ? (
          <p className="text-sm text-gray-500">No pending teacher registrations.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Teacher Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Registration Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingTeachers.map((teacher) => (
                <TableRow key={teacher.id}>
                  <TableCell>{teacher.teacher_code}</TableCell>
                  <TableCell>{`${teacher.first_name || ''} ${teacher.last_name || ''}`}</TableCell>
                  <TableCell>{teacher.email}</TableCell>
                  <TableCell>{new Date(teacher.created_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenDialog(teacher)}
                      disabled={processingIds.has(teacher.id)}
                    >
                      {processingIds.has(teacher.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Review'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {editingTeacher && (
          <EditApprovalDialog
            open={!!editingTeacher}
            onClose={handleCloseDialog}
            teacher={editingTeacher}
            classes={classes}
            onApprove={handleApprove}
            onReject={handleReject}
            isProcessing={processingIds.has(editingTeacher.id)}
          />
        )}
      </CardContent>
    </Card>
  );
};

function EditApprovalDialog({ open, onClose, teacher, classes, onApprove, onReject, isProcessing }) {
  const [department, setDepartment] = useState(teacher.department || '');

  const handleSubmit = () => {
    const updates = {};
    if (department) updates.department = department;
    onApprove(teacher.id, updates);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-black/50 data-[state=open]:animate-overlayShow fixed inset-0" />
        <Dialog.Content className="data-[state=open]:animate-contentShow fixed top-[50%] left-[50%] max-h-[85vh] w-[90vw] max-w-[500px] translate-x-[-50%] translate-y-[-50%] rounded-[6px] bg-white p-[25px] shadow-[hsl(206_22%_7%_/_35%)_0px_10px_38px_-10px,_hsl(206_22%_7%_/_20%)_0px_10px_20px_-15px] focus:outline-none">
          <Dialog.Title className="text-mauve12 m-0 text-[17px] font-medium">Review Teacher: {teacher.first_name} {teacher.last_name}</Dialog.Title>
          <Dialog.Description className="text-mauve11 mt-[10px] mb-5 text-[15px] leading-normal">
            Review the details and approve or reject this request.
          </Dialog.Description>

          <div className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="teacherCode">Teacher Code</Label>
              <Input id="teacherCode" value={teacher.teacher_code} readOnly />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={teacher.email} readOnly />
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
          </div>

          <div className="mt-[25px] flex justify-end gap-2">
            <Button
              variant="destructive"
              onClick={() => onReject(teacher.id)}
              disabled={isProcessing}
            >
              {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Reject'}
            </Button>
            <Button variant="outline" onClick={onClose} disabled={isProcessing}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={isProcessing}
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
