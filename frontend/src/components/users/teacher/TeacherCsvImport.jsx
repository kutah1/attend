import React, { useState, useRef } from 'react';
import {
  Button,
  Box,
  Typography,
  CircularProgress,
  Alert,
  Paper,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { styled } from '@mui/material/styles';
import { toast } from 'sonner';
import useAuthStore from '../../../stores/authStore';
import { db } from '../../../db';
import Papa from 'papaparse';

/**
 * Hidden input for file selection.
 * Keeps the file input accessible but visually hidden,
 * so we can use a custom Button to trigger it.
 */
const VisuallyHiddenInput = styled('input')({
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  height: 1,
  width: 1,
  overflow: 'hidden',
  position: 'absolute',
  whiteSpace: 'nowrap',
});

const TeacherCsvImport = () => {
  // ---------------------
  // Stores & Auth
  // ---------------------
  const { user } = useAuthStore(); // Current logged-in teacher info
  const schoolId = user?.profile?.school_id;
  const classId = user?.profile?.class_id;

  // ---------------------
  // Component State
  // ---------------------
  const [loading, setLoading] = useState(false); // Uploading state
  const [file, setFile] = useState(null); // Selected CSV file
  const [error, setError] = useState(null); // Error messages

  const fileInputRef = useRef(); // Reference to reset file input after upload

  // ---------------------
  // Handlers
  // ---------------------

  /**
   * Handle file selection.
   * Validates file type (must be CSV) and stores it in state.
   */
  const handleFileChange = (event) => {
    const selectedFile = event.target.files[0];
    if (selectedFile?.type === 'text/csv') {
      setFile(selectedFile);
      setError(null); // Clear previous errors
    } else {
      setFile(null);
      setError('Please select a valid CSV file.');
    }
  };

  /**
   * Handle file upload and staging.
   * Reads file as text and calls import function from store.
   */
  const handleUpload = async () => {
    if (!file) return setError('No file selected.');

    // Check if user and school info are present
    if (!schoolId || !user?.teacher_code) {
      const message = 'Authentication or school information missing. Cannot import.';
      setError(message);
      toast.error(message);
      return;
    }

    setLoading(true);
    setError(null);

    const reader = new FileReader();

    // Called once file is read
    reader.onload = async (e) => {
      try {
        const csvString = e.target.result;

        // Parse CSV data
        const results = Papa.parse(csvString, {
          header: true,
          skipEmptyLines: true,
          transformHeader: header => header.trim(),
        });

        if (results.errors.length > 0) {
          throw new Error(`CSV parsing errors: ${results.errors.map(e => e.message).join(', ')}`);
        }

        // Validate required columns
        const requiredColumns = ['student_code', 'first_name', 'last_name', 'class_id'];
        const missingColumns = requiredColumns.filter(col => !results.meta.fields.includes(col));
        if (missingColumns.length > 0) {
          throw new Error(`Missing required columns: ${missingColumns.join(', ')}`);
        }

        // Stage the import in import_staging_local
        const timestamp = new Date().toISOString();
        await db.import_staging_local.add({
          school_id: schoolId,
          upload_timestamp: timestamp,
          data_type: 'students',
          raw_data_json: JSON.stringify(results.data),
          status: 'pending_sync',
          error_details: null,
          created_by: user.teacher_code,
          created_by_role: user.role // Add user role
        });

        toast.success('CSV uploaded and staged for approval!');
        setFile(null); // Reset selected file
        if (fileInputRef.current) fileInputRef.current.value = ''; // Reset input

      } catch (err) {
        console.error('CSV processing error:', err);
        setError(err.message);
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };

    // Handle file read error
    reader.onerror = () => {
      setError('Failed to read the CSV file.');
      setLoading(false);
    };

    reader.readAsText(file); // Start reading file
  };

  // ---------------------
  // Render Component
  // ---------------------
  return (
    <Paper sx={{ p: 3, mt: 3 }}>
      {/* Header */}
      <Typography variant="h6" gutterBottom>
        Import Students from CSV
      </Typography>

      {/* File selection and upload buttons */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
        {/* Custom file select button */}
        <Button
          component="label"
          variant="contained"
          startIcon={<CloudUploadIcon />}
        >
          {file ? file.name : 'Select CSV File'}
          <VisuallyHiddenInput
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            ref={fileInputRef}
          />
        </Button>

        {/* Upload button */}
        <Button
          variant="outlined"
          onClick={handleUpload}
          disabled={!file || loading || !schoolId || !user?.teacher_code}
          startIcon={loading ? <CircularProgress size={20} /> : null}
        >
          {loading ? 'Uploading...' : 'Upload and Stage'}
        </Button>
      </Box>

      {/* Display error messages */}
      {error && <Alert severity="error">{error}</Alert>}

      {/* Warn if school ID or teacher code missing */}
      {!schoolId && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          School ID not found. Please ensure you are assigned to a school.
        </Alert>
      )}
      {!user?.teacher_code && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          Teacher code not found. Please complete your profile.
        </Alert>
      )}

      {/* Info about CSV requirements */}
      <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
        Upload a CSV file containing student data (e.g., firstName, lastName, student_code).
        This data will be staged for Headteacher approval.
      </Typography>
    </Paper>
  );
};

export default TeacherCsvImport;
