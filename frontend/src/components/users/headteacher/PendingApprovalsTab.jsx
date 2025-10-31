import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  Paper,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
} from '@mui/material';
import { toast } from 'sonner';
import { supabase } from '../../../utils/supabaseClient';
import useAuthStore from '../../../stores/authStore';
// import { useTeachers } from '../../../hooks/useDexie'; // Removed

const PendingApprovalsTab = ({ classes = [] }) => {
  const { schoolId } = useAuthStore();
  // const allTeachers = useTeachers(schoolId); // Removed
  const [loading, setLoading] = useState(true);
  const [processingIds, setProcessingIds] = useState(new Set());
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [pendingTeachers, setPendingTeachers] = useState([]); // New state

  const fetchPendingTeachers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('teachers_cloud')
        .select('id, teacher_code, department, created_at') // Select only necessary fields
        .eq('school_id', schoolId)
        .eq('approved', false);

      if (error) throw error;
      setPendingTeachers(data);
    } catch (error) {
      console.error('Error fetching pending teachers:', error);
      toast.error('Failed to load pending teachers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (schoolId) {
      fetchPendingTeachers();
    }
  }, [schoolId]);

  // console.log('PendingApprovalsTab - schoolId:', schoolId); // Removed
  // console.log('PendingApprovalsTab - allTeachers:', allTeachers); // Removed
  // console.log('PendingApprovalsTab - pendingTeachers:', pendingTeachers); // Removed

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
      toast.info('Teacher rejected. The list will update.');
      handleCloseDialog();
      fetchPendingTeachers(); // Re-fetch after action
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
      console.log(`Attempting to invoke 'approve-teacher' for teacherId: ${teacherId}`);
      const { error } = await supabase.functions.invoke('approve-teacher', {
        body: { teacher_id: teacherId, updates },
      });
      if (error) throw error;
      toast.success('Teacher approved! The list will update.');
      handleCloseDialog();
      fetchPendingTeachers(); // Re-fetch after action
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
    <Paper sx={{ p: 4, borderRadius: 3, boxShadow: 3 }}>
      <Typography variant="h5" fontWeight="bold" gutterBottom>
        Pending Teacher Approvals
      </Typography>

      {pendingTeachers.length === 0 ? (
        <Typography color="textSecondary">No pending teacher registrations.</Typography>
      ) : (
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ backgroundColor: '#f9fafb' }}>
                <TableCell>Teacher Code</TableCell>
                <TableCell>Registration Date</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pendingTeachers.map((teacher) => (
                <TableRow key={teacher.id} hover>
                  <TableCell>{teacher.teacher_code}</TableCell>
                  <TableCell>{new Date(teacher.created_at).toLocaleDateString()}</TableCell>
                  <TableCell align="right">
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
        </TableContainer>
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
    </Paper>
  );
};

// Sub-component for the dialog
function EditApprovalDialog({ open, onClose, teacher, classes, onApprove, onReject, isProcessing }) {
  const [department, setDepartment] = useState(teacher.department || '');

  const handleSubmit = () => {
    const updates = {};
    if (department) updates.department = department;
    onApprove(teacher.id, updates);
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Review Teacher: {teacher.teacher_code}</DialogTitle>
      <DialogContent dividers>
        <Box component="form" sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 1 }}>
          <TextField
            label="Teacher Code"
            value={teacher.teacher_code}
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

export default PendingApprovalsTab;