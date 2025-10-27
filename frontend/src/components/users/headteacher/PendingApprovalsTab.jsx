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
// import { supabase } from '../../../utils/supabaseClient'; // No longer directly querying supabase for staged imports
import useAuthStore from '../../../stores/authStore';
import { useStagedImports } from '../../../hooks/useDexie';

const PendingApprovalsTab = () => {
  const { schoolId } = useAuthStore();
  const stagedImports = useStagedImports(schoolId);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [processingIds, setProcessingIds] = useState(new Set());

  useEffect(() => {
    if (stagedImports !== undefined) {
      setLoading(false);
    }
  }, [stagedImports]);

  // Filter staged imports to show only those awaiting approval from non-Headteacher roles
  const pendingImports = stagedImports?.filter(item =>
    (item.status === 'draft' || item.status === 'pending_sync') && item.created_by_role !== 'headteacher'
  ) || [];

  const setProcessing = (id, isProcessing) => {
    setProcessingIds((prev) => {
      const updated = new Set(prev);
      if (isProcessing) updated.add(id);
      else updated.delete(id);
      return updated;
    });
  };

  const handleApprove = async (importId) => {
    setProcessing(importId, true);
    try {
      await db.import_staging_local.update(importId, { status: 'pending_sync' });
      toast.success('Import approved and queued for sync!');
    } catch (err) {
      console.error('Error approving import:', err);
      toast.error(`Failed to approve import: ${err.message}`);
    } finally {
      setProcessing(importId, false);
    }
  };

  const handleReject = async (importId) => {
    setProcessing(importId, true);
    try {
      await db.import_staging_local.update(importId, { status: 'rejected' });
      toast.info('Import rejected.');
    } catch (err) {
      console.error('Error rejecting import:', err);
      toast.error(`Failed to reject import: ${err.message}`);
    } finally {
      setProcessing(importId, false);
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
                          onClick={() => handleApprove(item.id)}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          size="small"
                          disabled={isProcessing}
                          onClick={() => handleReject(item.id)}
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
