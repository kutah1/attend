import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Radio,
  RadioGroup,
  FormControlLabel,
  Box
} from '@mui/material';
import { format } from 'date-fns';

/**
 * Component for resolving version conflicts in attendance records
 */
const ConflictResolutionDialog = ({
  open,
  onClose,
  conflictData,
  onResolve
}) => {
  const [resolution, setResolution] = useState('server');
  const [customResolution, setCustomResolution] = useState({});

  if (!conflictData) return null;

  const { clientData, serverData, baseData } = conflictData;

  const handleResolve = () => {
    const finalResolution = resolution === 'custom' ? customResolution : resolution;
    onResolve(finalResolution);
    onClose();
  };

  const handleFieldResolution = (field) => (event) => {
    setCustomResolution(prev => ({
      ...prev,
      [field]: event.target.value
    }));
  };

  const renderFieldDiff = (field) => {
    const clientValue = clientData[field];
    const serverValue = serverData[field];
    const baseValue = baseData?.[field];

    const hasConflict = clientValue !== serverValue;
    if (!hasConflict) return null;

    return (
      <TableRow key={field}>
        <TableCell>{field}</TableCell>
        <TableCell>
          {typeof clientValue === 'object' 
            ? JSON.stringify(clientValue)
            : String(clientValue)
          }
        </TableCell>
        <TableCell>
          {typeof serverValue === 'object'
            ? JSON.stringify(serverValue)
            : String(serverValue)
          }
        </TableCell>
        <TableCell>
          <RadioGroup
            value={customResolution[field] || 'server'}
            onChange={handleFieldResolution(field)}
          >
            <FormControlLabel
              value="client"
              control={<Radio size="small" />}
              label="Use Local"
            />
            <FormControlLabel
              value="server"
              control={<Radio size="small" />}
              label="Use Server"
            />
          </RadioGroup>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>
        Resolve Conflicts
      </DialogTitle>
      <DialogContent>
        <Typography variant="subtitle1" color="error" gutterBottom>
          This record has been modified elsewhere. Please review the changes:
        </Typography>

        <Box sx={{ mb: 2 }}>
          <RadioGroup
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
            row
          >
            <FormControlLabel
              value="client"
              control={<Radio />}
              label="Keep Local Changes"
            />
            <FormControlLabel
              value="server"
              control={<Radio />}
              label="Use Server Version"
            />
            <FormControlLabel
              value="custom"
              control={<Radio />}
              label="Resolve Per Field"
            />
          </RadioGroup>
        </Box>

        {resolution === 'custom' && (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Field</TableCell>
                <TableCell>Local Value</TableCell>
                <TableCell>Server Value</TableCell>
                <TableCell>Resolution</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {Object.keys(clientData).map(field => renderFieldDiff(field))}
            </TableBody>
          </Table>
        )}

        <Typography variant="caption" color="textSecondary" sx={{ mt: 2, display: 'block' }}>
          Last synced: {format(new Date(conflictData.lastSync), 'PPpp')}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={handleResolve}
          variant="contained"
          color="primary"
        >
          Apply Resolution
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ConflictResolutionDialog;