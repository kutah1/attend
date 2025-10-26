import React, { useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Box, Table, TableHead, TableRow, TableCell, TableBody, TableContainer } from '@mui/material';
import Papa from 'papaparse';

const CSVImporter = ({ open, onClose, onImport }) => {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [parsedData, setParsedData] = useState(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    setError('');
    setParsedData(null); // Clear previous data

    if (selectedFile) {
      Papa.parse(selectedFile, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.data.length > 0) {
            setParsedData(results.data);
          } else {
            setError('CSV file is empty or has no valid data.');
          }
        },
        error: (err) => {
          setError(err.message);
        },
      });
    }
  };

  const handleImport = () => {
    if (!parsedData || parsedData.length === 0) {
      setError('No data to import. Please select a valid CSV file.');
      return;
    }
    onImport(parsedData);
    onClose();
  };

  const handleClose = () => {
    setFile(null);
    setError('');
    setParsedData(null);
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md">
      <DialogTitle>Import from CSV</DialogTitle>
      <DialogContent>
        <Box sx={{ my: 2 }}>
          <Typography variant="body1" gutterBottom>
            Select a CSV file to import. The file should have a header row with column names.
          </Typography>
          <input type="file" accept=".csv" onChange={handleFileChange} />
          {error && <Typography color="error" sx={{ mt: 1 }}>{error}</Typography>}
        </Box>

        {parsedData && parsedData.length > 0 && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="h6" gutterBottom>Preview ({parsedData.length} rows)</Typography>
            <TableContainer component={Box} sx={{ maxHeight: 300 }}>
              <Table stickyHeader size="small">
                <TableHead>
                  <TableRow>
                    {Object.keys(parsedData[0]).map((header) => (
                      <TableCell key={header} sx={{ fontWeight: 'bold' }}>{header}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {parsedData.slice(0, 5).map((row, rowIndex) => (
                    <TableRow key={rowIndex}>
                      {Object.values(row).map((value, colIndex) => (
                        <TableCell key={colIndex}>{value}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                  {parsedData.length > 5 && (
                    <TableRow>
                      <TableCell colSpan={Object.keys(parsedData[0]).length} align="center">
                        ... {parsedData.length - 5} more rows
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        <Button onClick={handleImport} variant="contained" disabled={!parsedData || parsedData.length === 0}>Import</Button>
      </DialogActions>
    </Dialog>
  );
};

export default CSVImporter;
