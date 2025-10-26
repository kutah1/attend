import React, { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Select,
  MenuItem,
  InputAdornment,
  AppBar,
  Toolbar,
  Typography,
  Menu,
} from '@mui/material';
import {
  Search as SearchIcon,
  Description as DescriptionIcon,
  LogoutRounded as LogoutIcon,
  AccountCircle as AccountIcon,
  School as SchoolIcon,
  Download as DownloadIcon,
  LightMode as LightModeIcon,
  DarkMode as DarkModeIcon,
  Save as SaveIcon,
  CheckBox as CheckBoxIcon,
  CheckBoxOutlineBlank as CheckBoxOutlineBlankIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import useAuthStore from '../../../stores/authStore';
import ProfileModal from '../../shared/ProfileModal';
import useThemeStore from '../../../stores/themeStore';

import { useStudents, useAttendance, useOfflineStatus } from '../../../hooks/useDexie';
import { db } from '../../../db';

// Attendance status mapping
const STATUS_MAP = {
  not_marked: 'Not Marked',
  present: 'Present',
  absent: 'Absent'
};



const Teacher = () => {
    const navigate = useNavigate();
  const { user, logout: authLogout } = useAuthStore();
  
  const { darkMode, toggleDarkMode } = useThemeStore();
  
  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [descriptionDialog, setDescriptionDialog] = useState({ open: false, studentId: null });
  const [description, setDescription] = useState('');
  const [profileMenu, setProfileMenu] = useState(null);
  const [profileDialog, setProfileDialog] = useState(false);
  const [saved, setSaved] = useState(true);
  const [selectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Get user info from auth store
  const classId = user?.profile?.class_id;
  const schoolId = user?.profile?.school_id;
  const teacherCode = user?.profile?.teacher_code;

  // Use Dexie hooks for live data
  const students = useStudents(classId, schoolId) || [];
  const attendanceRecords = useAttendance(classId, selectedDate, schoolId) || [];
  const isOffline = useOfflineStatus();

  // Handle bulk attendance marking
  const markBulkAttendance = async (status) => {
    try {
      const timestamp = new Date().toISOString();
      const bulkData = students.map(student => ({
        school_id: schoolId,
        class_id: classId,
        student_code: student.student_code,
        teacher_code: teacherCode,
        date: selectedDate,
        status,
        notes: '',
        local_updated_at: timestamp,
        server_updated_at: null,
        is_deleted: 0,
        needs_sync: 1
      }));

      await db.attendance.bulkPut(bulkData);
      setSaved(false);
      toast.success('Bulk attendance marked');
    } catch (error) {
      toast.error('Failed to mark bulk attendance');
      console.error(error);
    }
  };

  // Handle save attendance
  const handleSaveAttendance = async () => {
    try {
      // All changes are already saved to Dexie
      // Just trigger a sync
      await db.attendance
        .where('class_id')
        .equals(classId)
        .and(r => r.date === selectedDate)
        .and(r => r.needs_sync === 1)
        .modify({ needs_sync: 0 });
      
      setSaved(true);
      toast.success('Attendance saved successfully');
    } catch (error) {
      toast.error('Failed to save attendance');
      console.error(error);
    }
  };

  // Handle CSV export
  const handleExportCSV = () => {
    const headers = ['Date', 'Student Code', 'Name', 'Status', 'Description', 'Last Updated'];
    const csvData = attendanceRecords.map(record => {
      const student = students.find(s => s.student_code === record.student_code);
      return [
        record.date,
        record.student_code,
        student ? `${student.first_name} ${student.last_name}` : 'Unknown',
        STATUS_MAP[record.status] || record.status,
        record.notes || '',
        format(new Date(record.local_updated_at), 'yyyy-MM-dd HH:mm:ss')
      ];
    });
    
    const csvContent = [
      headers.join(','),
      ...csvData.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `attendance_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter students based on search
  const filteredStudents = students.filter(student =>
    student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.rollNumber.includes(searchQuery)
  );

  // Handle attendance change
  const handleAttendanceChange = async (studentCode, status) => {
    try {
      const timestamp = new Date().toISOString();
      await db.attendance.put({
        school_id: schoolId,
        class_id: classId,
        student_code: studentCode,
        teacher_code: teacherCode,
        date: selectedDate,
        status,
        notes: attendanceRecords.find(r => r.student_code === studentCode)?.notes || '',
        local_updated_at: timestamp,
        server_updated_at: null,
        is_deleted: 0,
        needs_sync: 1
      });
      setSaved(false);
    } catch (error) {
      toast.error('Failed to update attendance');
      console.error(error);
    }
  };

  // Handle description save
  const handleDescriptionSave = async () => {
    try {
      const record = attendanceRecords.find(r => r.student_code === descriptionDialog.studentId);
      if (record) {
        await db.attendance.update(record.id, {
          notes: description,
          local_updated_at: new Date().toISOString(),
          needs_sync: 1
        });
      } else {
        await db.attendance.add({
          school_id: schoolId,
          class_id: classId,
          student_code: descriptionDialog.studentId,
          teacher_code: teacherCode,
          date: selectedDate,
          status: 'not_marked',
          notes: description,
          local_updated_at: new Date().toISOString(),
          server_updated_at: null,
          is_deleted: 0,
          needs_sync: 1
        });
      }
      setSaved(false);
      setDescriptionDialog({ open: false, studentId: null });
      setDescription('');
    } catch (error) {
      toast.error('Failed to save description');
      console.error(error);
    }
  };

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-gray-900 text-white' : 'bg-gray-50'}`}>
      {/* Header */}
      <AppBar position="static" className={`${darkMode ? 'bg-gray-800' : 'bg-white'} border-b border-[#0cff41]`}>
        <Toolbar className="justify-between">
          <div className="flex items-center">
            <SchoolIcon sx={{ mr: 2 }} className="text-[#0cff41]" />
            <Typography variant="h6" className={`font-bold ${darkMode ? 'text-white' : 'text-[#0F172A]'}`}>
              Teacher Dashboard
            </Typography>
          </div>
          <div className="flex items-center gap-2">
            <IconButton onClick={toggleDarkMode} className="text-[#0F172A]">
              {darkMode ? <LightModeIcon /> : <DarkModeIcon />}
            </IconButton>
            <IconButton onClick={(e) => setProfileMenu(e.currentTarget)}>
              <AccountIcon />
            </IconButton>
          </div>
        </Toolbar>
      </AppBar>

      {/* Profile Menu */}
      <Menu
        anchorEl={profileMenu}
        open={Boolean(profileMenu)}
        onClose={() => setProfileMenu(null)}
      >
        <MenuItem onClick={() => {
          setProfileDialog(true);
          setProfileMenu(null);
        }}>
          <AccountIcon className="mr-2" /> Profile
        </MenuItem>
        <MenuItem onClick={() => {
          authLogout();
          toast.success('Logged out successfully');
          navigate('/login');
        }}>
          <LogoutIcon className="mr-2" /> Logout
        </MenuItem>
      </Menu>

      {/* Main Content */}
      <div className="p-6">
        <Paper className={`p-6 mb-6 shadow-lg rounded-xl ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <Typography variant="h5" className={`font-semibold ${darkMode ? 'text-white' : 'text-[#0F172A]'}`}>
              {`Class ${user?.profile?.class || 'Not Assigned'} Attendance`}
            </Typography>
            <div className="flex flex-wrap gap-2">
              <Button 
                variant="contained"
                onClick={() => markBulkAttendance('present')}
                startIcon={<CheckBoxIcon />}
                className="bg-[#0cff41] hover:bg-[#0bdf39] text-white normal-case"
              >
                Mark All Present
              </Button>
              <Button 
                variant="outlined"
                onClick={() => markBulkAttendance('absent')}
                startIcon={<CheckBoxOutlineBlankIcon />}
                className="border-[#0cff41] text-[#0cff41] hover:bg-green-50 normal-case"
              >
                Mark All Absent
              </Button>
              <Button 
                variant="contained"
                onClick={handleSaveAttendance}
                disabled={saved}
                startIcon={<SaveIcon />}
                className={`${saved ? 'bg-gray-400' : 'bg-[#0cff41] hover:bg-[#0bdf39]'} text-white normal-case`}
              >
                Save Attendance
              </Button>
              <Button 
                variant="outlined"
                onClick={handleExportCSV}
                startIcon={<DownloadIcon />}
                className="border-[#0cff41] text-[#0cff41] hover:bg-green-50 normal-case"
              >
                Export CSV
              </Button>
            </div>
            <TextField
              placeholder="Search students..."
              variant="outlined"
              size="small"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon className="text-gray-400" />
                  </InputAdornment>
                ),
              }}
              className="w-64"
            />
          </div>

          <TableContainer 
            component={Paper} 
            className={`shadow-sm rounded-xl overflow-hidden ${darkMode ? 'bg-gray-800' : 'bg-white'}`}
          >
            <Table>
              <TableHead>
                <TableRow className={darkMode ? 'bg-gray-700' : 'bg-gray-50'}>
                  <TableCell className={`font-semibold ${darkMode ? 'text-white' : ''}`}>Roll No</TableCell>
                  <TableCell className={`font-semibold ${darkMode ? 'text-white' : ''}`}>Name</TableCell>
                  <TableCell className={`font-semibold ${darkMode ? 'text-white' : ''}`}>Attendance</TableCell>
                  <TableCell className={`font-semibold ${darkMode ? 'text-white' : ''}`}>Description</TableCell>
                  <TableCell className={`font-semibold ${darkMode ? 'text-white' : ''}`}>Time</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredStudents.map((student) => {
                  const attendanceRecord = attendanceRecords.find(
                    r => r.student_code === student.student_code
                  );
                  
                  return (
                    <TableRow 
                      key={student.student_code} 
                      hover 
                      className={darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-50'}
                    >
                      <TableCell className={darkMode ? 'text-white' : ''}>
                        {student.student_code}
                      </TableCell>
                      <TableCell className={darkMode ? 'text-white' : ''}>
                        {`${student.first_name} ${student.last_name}`}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={attendanceRecord?.status || 'not_marked'}
                          onChange={(e) => {
                            handleAttendanceChange(student.student_code, e.target.value);
                          }}
                          size="small"
                          className={`w-32 ${darkMode ? 'text-white bg-gray-700' : ''}`}
                          MenuProps={{
                            PaperProps: {
                              className: darkMode ? 'bg-gray-700 text-white' : ''
                            }
                          }}
                        >
                          <MenuItem value="not_marked">Not Marked</MenuItem>
                          <MenuItem value="present">Present</MenuItem>
                          <MenuItem value="absent">Absent</MenuItem>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <IconButton
                          onClick={() => {
                            setDescriptionDialog({ open: true, studentId: student.student_code });
                            setDescription(attendanceRecord?.notes || '');
                          }}
                          className={`hover:bg-green-50 ${darkMode ? 'text-white' : ''}`}
                        >
                          <DescriptionIcon />
                        </IconButton>
                      </TableCell>
                      <TableCell className={darkMode ? 'text-white' : ''}>
                        {attendanceRecord?.local_updated_at 
                          ? format(new Date(attendanceRecord.local_updated_at), 'yyyy-MM-dd HH:mm:ss')
                          : '-'}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </div>

      {/* Description Dialog */}
      <Dialog 
        open={descriptionDialog.open} 
        onClose={() => setDescriptionDialog({ open: false, studentId: null })}
        PaperProps={{
          className: darkMode ? 'bg-gray-800 text-white' : ''
        }}
      >
        <DialogTitle className={darkMode ? 'text-white' : ''}>Add Description</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Description"
            type="text"
            fullWidth
            multiline
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={darkMode ? 'bg-gray-700 rounded-lg text-white' : ''}
            InputProps={{
              className: darkMode ? 'text-white' : ''
            }}
            InputLabelProps={{
              className: darkMode ? 'text-gray-300' : ''
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button 
            onClick={() => setDescriptionDialog({ open: false, studentId: null })}
            className={darkMode ? 'text-white' : ''}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleDescriptionSave} 
            variant="contained"
            className="bg-[#0cff41] hover:bg-[#0bdf39] text-white"
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Profile Modal */}
      <ProfileModal 
        open={profileDialog}
        onClose={() => setProfileDialog(false)}
        user={user}
        darkMode={darkMode}
      />
    </div>
  );
};

export default Teacher;