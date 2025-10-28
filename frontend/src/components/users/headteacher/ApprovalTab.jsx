import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
} from '@mui/material'; // MUI components will be replaced incrementally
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
    return <CircularProgress />;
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
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Registration Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingTeachers.map((teacher) => (
                <TableRow key={teacher.id}>
                  <TableCell>{`${teacher.first_name || ''} ${teacher.last_name || ''}`}</TableCell>
                  <TableCell>{teacher.email}</TableCell>
                  <TableCell>{new Date(teacher.created_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="contained"
                      size="small"
                      onClick={() => handleOpenDialog(teacher)}
                      disabled={processingIds.has(teacher.id)}
                    >
                      Review & Approve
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
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Review Teacher: {teacher.first_name} {teacher.last_name}</DialogTitle>
      <DialogContent dividers>
        <Box component="form" sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 1 }}>
          <TextField
            label="Email"
            value={teacher.email}
            InputProps={{ readOnly: true }}
            variant="filled"
          />
          <TextField
            label="Department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            fullWidth
          />
        </Box>
      </DialogContent>
      <DialogActions sx={{ p: '16px 24px' }}>
        <Button onClick={() => onReject(teacher.id)} color="error" disabled={isProcessing}>
          Reject
        </Button>
        <Box sx={{ flex: '1 1 auto' }} />
        <Button onClick={onClose} disabled={isProcessing}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" color="success" disabled={isProcessing}>
          {isProcessing ? <CircularProgress size={24} /> : 'Save & Approve'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ApprovalTab;
