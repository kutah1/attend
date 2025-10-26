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
} from '@mui/material';
import { toast } from 'sonner';
import { db } from '../../../db';
import { supabase } from '../../../utils/supabaseClient';
import useAuthStore from '../../../stores/authStore';

const PendingApprovalsTab = () => {
  const { schoolId } = useAuthStore();
  const [pendingImports, setPendingImports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [processingIds, setProcessingIds] = useState(new Set());

  // Fetch pending imports from local DB
  const fetchPendingImports = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from('students_cloud')
        .select('*')
        .eq('school_id', schoolId)
        .eq('status', 'pending_approval');

      if (fetchError) throw fetchError;

      // For display, we might want to re-associate PII from local import_staging_local
      // This requires fetching corresponding import_staging_local records
      const pendingStudentsWithPII = await Promise.all(data.map(async (cloudStudent) => {
        const importRecord = await db.import_staging_local
          .where('school_id').equals(cloudStudent.school_id)
          .and(imp => {
            const parsedData = JSON.parse(imp.raw_data_json);
            return parsedData.some(s => s.student_code === cloudStudent.student_code);
          })
          .first();

        let pii = {};
        if (importRecord) {
          const parsedData = JSON.parse(importRecord.raw_data_json);
          const matchingStudent = parsedData.find(s => s.student_code === cloudStudent.student_code);
          if (matchingStudent) {
            pii = { first_name: matchingStudent.first_name, last_name: matchingStudent.last_name };
          }
        }
        return { ...cloudStudent, ...pii, import_staging_id: importRecord?.id };
      }));

      setPendingImports(pendingStudentsWithPII);
    } catch (err) {
      console.error('Error fetching pending imports:', err);
      setError('Failed to load pending imports.');
      toast.error('Failed to load pending imports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (schoolId) fetchPendingImports();
  }, [schoolId]);

  const setProcessing = (id, isProcessing) => {
    setProcessingIds((prev) => {
      const updated = new Set(prev);
      if (isProcessing) updated.add(id);
      else updated.delete(id);
      return updated;
    });
  };

  const handleApprove = async (studentId, importStagingId) => {
    setProcessing(studentId, true);
    try {
      const { error: updateError } = await supabase
        .from('students_cloud')
        .update({ status: 'enrolled' })
        .eq('id', studentId);

      if (updateError) throw new Error(updateError.message);

      if (importStagingId) {
        await db.import_staging_local.update(importStagingId, { status: 'complete' });
      }
      toast.success('Student approved successfully!');
      fetchPendingImports();
    } catch (err) {
      console.error('Error approving student:', err);
      toast.error(`Failed to approve student: ${err.message}`);
    } finally {
      setProcessing(studentId, false);
    }
  };

  const handleReject = async (studentId, importStagingId) => {
    setProcessing(studentId, true);
    try {
      const { error: deleteError } = await supabase.from('students_cloud').delete().eq('id', studentId);
      if (deleteError) throw new Error(deleteError.message);

      if (importStagingId) {
        await db.import_staging_local.update(importStagingId, { status: 'rejected' });
      }
      toast.info('Student rejected.');
      fetchPendingImports();
    } catch (err) {
      console.error('Error rejecting student:', err);
      toast.error(`Failed to reject student: ${err.message}`);
    } finally {
      setProcessing(studentId, false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error" sx={{ mt: 4 }}>{error}</Alert>;
  }

  return (
    <Paper sx={{ p: 4, borderRadius: 3, boxShadow: 3 }}>
      <Typography variant="h5" fontWeight="bold" gutterBottom>
        Pending Student Approvals
      </Typography>

      {pendingImports.length === 0 ? (
        <Typography color="textSecondary">
          No pending student imports requiring approval.
        </Typography>
      ) : (
        <TableContainer sx={{ borderRadius: 2, overflow: 'hidden', minWidth: 600 }}>
          <Table>
            <TableHead>
              <TableRow sx={{ backgroundColor: '#f9fafb' }}>
                <TableCell>Import ID</TableCell>
                <TableCell>Uploaded By</TableCell>
                <TableCell>Upload Date</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Raw Data (Preview)</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pendingImports.map((item) => {
                let preview = '';
                try {
                  preview = JSON.stringify(JSON.parse(item.raw_data_json), null, 2);
                } catch {
                  preview = '[Invalid JSON data]';
                }

                const isProcessing = processingIds.has(item.id);

                return (
                  <TableRow key={item.id} hover>
                    <TableCell>{item.id.slice(0, 8)}...</TableCell>
                    <TableCell>{item.created_by || 'Unknown'}</TableCell>
                    <TableCell>{new Date(item.upload_timestamp).toLocaleDateString()}</TableCell>
                    <TableCell>{item.status}</TableCell>
                    <TableCell>
                      <pre style={{ fontSize: 12, maxHeight: 80, overflow: 'auto' }}>{preview}</pre>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          variant="contained"
                          color="success"
                          size="small"
                          disabled={isProcessing}
                          onClick={() => handleApprove(item.id, item.import_staging_id)}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          size="small"
                          disabled={isProcessing}
                          onClick={() => handleReject(item.id, item.import_staging_id)}
                        >
                          Reject
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Paper>
  );
};

export default PendingApprovalsTab;
