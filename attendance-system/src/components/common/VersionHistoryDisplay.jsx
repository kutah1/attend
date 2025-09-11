import React, { useState, useEffect } from 'react';
import {
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  List,
  ListItem,
  ListItemText,
  Typography,
  Tooltip,
  Box
} from '@mui/material';
import HistoryIcon from '@mui/icons-material/History';
import { format } from 'date-fns';

/**
 * Component to display version history for any entity
 * Can be added to existing forms without modifying them
 */
const VersionHistoryDisplay = ({ 
  entityType,
  entityId,
  onFetchHistory,
  buttonSize = 'medium',
  placement = 'end'
}) => {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await onFetchHistory(entityId);
      setHistory(response.data || []);
    } catch (err) {
      setError(err.message);
      console.error('Failed to fetch version history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchHistory();
    }
  }, [open, entityId]);

  const handleOpen = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  const renderVersion = (version) => {
    const changes = [];
    if (version.changes) {
      for (const [field, value] of Object.entries(version.changes)) {
        changes.push(`${field}: ${JSON.stringify(value)}`);
      }
    }

    return (
      <ListItem key={version.version} divider>
        <ListItemText
          primary={
            <Typography variant="subtitle2">
              Version: {version.version.substring(0, 8)}...
            </Typography>
          }
          secondary={
            <>
              <Typography variant="caption" display="block" color="textSecondary">
                Created: {format(new Date(version.created_at), 'PPpp')}
              </Typography>
              {changes.length > 0 && (
                <Typography variant="caption" display="block" color="textSecondary">
                  Changes: {changes.join(', ')}
                </Typography>
              )}
            </>
          }
        />
      </ListItem>
    );
  };

  const button = (
    <Tooltip title="View Version History">
      <IconButton
        onClick={handleOpen}
        size={buttonSize}
        color="primary"
      >
        <HistoryIcon />
      </IconButton>
    </Tooltip>
  );

  return (
    <>
      {placement === 'end' ? (
        <Box display="inline" ml={1}>
          {button}
        </Box>
      ) : (
        button
      )}

      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Version History
        </DialogTitle>
        <DialogContent>
          {loading ? (
            <Typography>Loading history...</Typography>
          ) : error ? (
            <Typography color="error">{error}</Typography>
          ) : history.length === 0 ? (
            <Typography>No version history available</Typography>
          ) : (
            <List>
              {history.map(renderVersion)}
            </List>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default VersionHistoryDisplay;