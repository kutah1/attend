import React, { useState, useEffect } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Tab,
  Tabs,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  InputAdornment,
  CircularProgress,
  Menu,
  MenuItem,
} from '@mui/material';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  School as SchoolIcon,
  Search as SearchIcon,
  Save as SaveIcon,
  Download as DownloadIcon,
  LogoutRounded as LogoutIcon,
  AccountCircle as AccountIcon,
  Settings as SettingsIcon,
} from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import useAttendanceStore from '../../../stores/attendanceStore';
import { exportToCsv, generateAttendanceReport } from '../../../utils/exportUtils';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import ProfileModal from '../../shared/ProfileModal';
import useAuthStore from '../../../stores/authStore';

// Mock Data
const MOCK_STUDENTS = [
  { id: 1, name: 'John Doe', class: '10A', rollNumber: '101' },
  { id: 2, name: 'Jane Smith', class: '10B', rollNumber: '102' },
  { id: 3, name: 'Mike Johnson', class: '9A', rollNumber: '103' },
  { id: 4, name: 'Sarah Williams', class: '9B', rollNumber: '104' },
  { id: 5, name: 'Tom Brown', class: '11A', rollNumber: '105' },
];

const MOCK_TEACHERS = [
  { id: 1, name: 'Mr. Anderson', subject: 'Mathematics', contact: '123-456-7890' },
  { id: 2, name: 'Mrs. Davis', subject: 'English', contact: '234-567-8901' },
  { id: 3, name: 'Mr. Wilson', subject: 'Science', contact: '345-678-9012' },
  { id: 4, name: 'Ms. Taylor', subject: 'History', contact: '456-789-0123' },
  { id: 5, name: 'Mr. Martinez', subject: 'Physics', contact: '567-890-1234' },
];

// TabPanel component for handling tab content
function TabPanel({ children, value, index }) {
  return (
    <div role="tabpanel" hidden={value !== index}>
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

const Headteacher = () => {
  const navigate = useNavigate();
  const { user, logout: authLogout } = useAuthStore();
  
  // State management
  const [activeTab, setActiveTab] = useState(0);
  const [editDialog, setEditDialog] = useState({ open: false, type: '', data: null });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, type: '', id: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [profileMenu, setProfileMenu] = useState(null);
  const [profileDialog, setProfileDialog] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  // Get data from store
  const {
    students,
    teachers,
    addStudent,
    updateStudent,
    deleteStudent,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    attendance,
    logout,
  } = useAttendanceStore();

  // Handle profile menu
  const handleProfileMenuClick = (event) => {
    setProfileMenu(event.currentTarget);
  };

  // Handle profile menu close
  const handleProfileMenuClose = () => {
    setProfileMenu(null);
  };

  // Handle logout
  const handleLogout = () => {
    authLogout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  // Form handling
  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  // Handle tab change
  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
    setSearchQuery('');
  };

  // Filter students and teachers based on search query
  const filteredStudents = students.filter(student =>
    student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.class.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.rollNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredTeachers = teachers.filter(teacher =>
    teacher.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    teacher.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
    teacher.contact.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (date) => {
    const d = new Date(date);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString()}`;
  };

  // Handle edit
  const handleEdit = (type, data) => {
    setEditDialog({ open: true, type, data });
    reset(data); // Pre-fill form with existing data
  };

  // Handle delete confirmation
  const handleDeleteConfirm = (type, id) => {
    setDeleteDialog({ open: true, type, id });
  };

  // Handle export to CSV
  // Mock attendance data
  const MOCK_ATTENDANCE = {
    '10A': [
      { studentId: 1, status: 'present', date: '2025-10-01' },
      { studentId: 1, status: 'present', date: '2025-10-02' },
      { studentId: 1, status: 'absent', date: '2025-10-03' },
      { studentId: 2, status: 'present', date: '2025-10-01' },
      { studentId: 2, status: 'present', date: '2025-10-02' },
      { studentId: 2, status: 'present', date: '2025-10-03' },
    ],
    '10B': [
      { studentId: 3, status: 'present', date: '2025-10-01' },
      { studentId: 3, status: 'absent', date: '2025-10-02' },
      { studentId: 4, status: 'present', date: '2025-10-01' },
      { studentId: 4, status: 'present', date: '2025-10-02' },
    ],
  };

  const handleExport = async (classId) => {
    try {
      setExportLoading(true);
      const classTeacher = MOCK_TEACHERS.find(t => t.subject === 'Mathematics');
      const classAttendance = MOCK_ATTENDANCE[classId] || [];
      
      const reportData = MOCK_STUDENTS
        .filter(student => student.class === classId)
        .map(student => {
          const studentAttendance = classAttendance.filter(a => a.studentId === student.id);
          const presentCount = studentAttendance.filter(a => a.status === 'present').length;
          const totalDays = classAttendance.filter(a => a.studentId === student.id).length;
          
          return {
            rollNumber: student.rollNumber,
            name: student.name,
            totalClasses: totalDays,
            present: presentCount,
            percentage: totalDays ? Math.round((presentCount / totalDays) * 100) : 0,
            teacher: classTeacher.name
          };
        });

      const headers = [
        { key: 'rollNumber', label: 'Roll Number' },
        { key: 'name', label: 'Student Name' },
        { key: 'totalClasses', label: 'Total Classes' },
        { key: 'present', label: 'Present' },
        { key: 'percentage', label: 'Attendance %' },
        { key: 'teacher', label: 'Class Teacher' }
      ];

      const success = await exportToCsv(reportData, `attendance-${classId}-${Date.now()}.csv`, headers);
      
      if (success) {
        toast.success(`Attendance report for Class ${classId} exported successfully`);
      } else {
        toast.error('Failed to export attendance report');
      }
    } catch (error) {
      console.error('Error exporting attendance report:', error);
      toast.error('Error exporting attendance report');
    } finally {
      setExportLoading(false);
    }
  };

  // Handle form submission for edit
  const onSubmit = (formData) => {
    const { type, data } = editDialog;
    
    if (type === 'student') {
      updateStudent(data.id, formData);
    } else {
      updateTeacher(data.id, formData);
    }
    
    toast.success(`${type} updated successfully`);
    setEditDialog({ open: false, type: '', data: null });
  };

  // Handle delete
  const handleDelete = () => {
    const { type, id } = deleteDialog;
    
    if (type === 'student') {
      deleteStudent(id);
    } else {
      deleteTeacher(id);
    }
    
    toast.success(`${type} deleted successfully`);
    setDeleteDialog({ open: false, type: '', id: null });
  };

  return (
    <div>
      {/* Header */}
      <AppBar position="static" className="bg-white border-b">
        <Toolbar className="justify-between">
          <div className="flex items-center">
            <SchoolIcon sx={{ mr: 2 }} className="text-[#0cff41]" />
            <Typography variant="h6" className="font-bold hidden sm:block text-[#0F172A]">
              Headteacher Dashboard
            </Typography>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <Button
              variant="outlined"
              onClick={() => handleExport(activeTab === 2 ? null : students[0]?.class)}
              className="border-[#0cff41] text-[#0cff41] hover:bg-green-50 hidden sm:flex"
              startIcon={<SaveIcon />}
              disabled={exportLoading}
            >
              {exportLoading ? 'Exporting...' : 'Export Data'}
            </Button>
            <IconButton 
              className="sm:hidden text-[#0cff41]"
              onClick={() => handleExport(activeTab === 2 ? null : students[0]?.class)}
              disabled={exportLoading}
            >
              <SaveIcon />
            </IconButton>
            <IconButton color="inherit" onClick={handleProfileMenuClick}>
              <AccountIcon />
            </IconButton>
          </div>
        </Toolbar>
      </AppBar>

      {/* Profile Menu */}
      <Menu
        anchorEl={profileMenu}
        open={Boolean(profileMenu)}
        onClose={handleProfileMenuClose}
      >
        <MenuItem onClick={() => {
          setProfileDialog(true);
          handleProfileMenuClose();
        }}>
          <AccountIcon className="mr-2" /> Profile
        </MenuItem>
        <MenuItem onClick={handleLogout}>
          <LogoutIcon className="mr-2" /> Logout
        </MenuItem>
      </Menu>

      {/* Navigation Tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }} className="bg-white">
        <Tabs 
          value={activeTab} 
          onChange={handleTabChange}
          className="px-6"
          TabIndicatorProps={{
            style: {
              backgroundColor: '#0cff41'
            }
          }}
          sx={{
            '& .MuiTab-root': {
              color: '#0F172A',
              '&.Mui-selected': {
                color: '#0cff41',
              },
            },
          }}
        >
          <Tab label="Students" />
          <Tab label="Teachers" />
          <Tab label="Attendance Reports" />
        </Tabs>
      </Box>

      <div className="p-2 sm:p-4 md:p-6">
        {/* Students Tab */}
        <TabPanel value={activeTab} index={0}>
          <Paper className="p-3 sm:p-4 md:p-6 rounded-xl shadow-lg">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4 sm:gap-0">
              <Typography variant="h5" className="font-semibold text-xl sm:text-2xl">
                Student Management
              </Typography>
              <TextField
                placeholder="Search students..."
                variant="outlined"
                size="small"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-64"
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon className="text-gray-400" />
                    </InputAdornment>
                  ),
                }}
              />
            </div>
            
            <div className="overflow-x-auto">
              <TableContainer className="rounded-lg overflow-hidden min-w-[600px]">
                <Table>
                  <TableHead>
                    <TableRow className="bg-gray-50">
                      <TableCell className="font-semibold">Name</TableCell>
                      <TableCell className="font-semibold">Class</TableCell>
                      <TableCell className="font-semibold">Roll Number</TableCell>
                      <TableCell className="font-semibold">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredStudents.map((student) => (
                      <TableRow key={student.id} className="hover:bg-gray-50">
                        <TableCell className="font-medium">{student.name}</TableCell>
                        <TableCell>{student.class}</TableCell>
                        <TableCell>{student.rollNumber}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <IconButton 
                              onClick={() => handleEdit('student', student)}
                              className="hover:bg-green-50"
                              size="small"
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                            <IconButton 
                              onClick={() => handleDeleteConfirm('student', student.id)}
                              className="hover:bg-red-50"
                              size="small"
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </div>
          </Paper>
        </TabPanel>

        {/* Teachers Tab */}
        <TabPanel value={activeTab} index={1}>
          <Paper className="p-3 sm:p-4 md:p-6 rounded-xl shadow-lg">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4 sm:gap-0">
              <Typography variant="h5" className="font-semibold text-xl sm:text-2xl">
                Teacher Management
              </Typography>
              <TextField
                placeholder="Search teachers..."
                variant="outlined"
                size="small"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-64"
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon className="text-gray-400" />
                    </InputAdornment>
                  ),
                }}
              />
            </div>

            <div className="overflow-x-auto">
              <TableContainer className="rounded-lg overflow-hidden min-w-[600px]">
                <Table>
                  <TableHead>
                    <TableRow className="bg-gray-50">
                      <TableCell className="font-semibold">Name</TableCell>
                      <TableCell className="font-semibold">Subject</TableCell>
                      <TableCell className="font-semibold">Contact</TableCell>
                      <TableCell className="font-semibold">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredTeachers.map((teacher) => (
                      <TableRow key={teacher.id} className="hover:bg-gray-50">
                        <TableCell className="font-medium">{teacher.name}</TableCell>
                        <TableCell>{teacher.subject}</TableCell>
                        <TableCell>{teacher.contact}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <IconButton 
                              onClick={() => handleEdit('teacher', teacher)}
                              className="hover:bg-green-50"
                              size="small"
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                            <IconButton 
                              onClick={() => handleDeleteConfirm('teacher', teacher.id)}
                              className="hover:bg-red-50"
                              size="small"
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </div>
          </Paper>
        </TabPanel>

        {/* Attendance Reports Tab */}
        <TabPanel value={activeTab} index={2}>
          <Paper className="p-3 sm:p-4 md:p-6 rounded-xl shadow-lg">
            <Typography variant="h5" className="font-semibold text-xl sm:text-2xl mb-6">
              Attendance Reports
            </Typography>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {['10A', '10B', '9A', '9B', '11A'].map((className) => (
                <Paper key={className} className="p-3 sm:p-4 rounded-lg hover:shadow-md transition-shadow">
                  <Typography variant="h6" className="mb-2">Class {className}</Typography>
                  <div className="flex flex-col sm:flex-row justify-between gap-3 sm:items-center">
                    <div>
                      <Typography variant="body2" color="textSecondary">
                        Teacher: Mr. Anderson
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Last Updated: {formatDate(new Date())}
                      </Typography>
                    </div>
                    <Button
                      variant="outlined"
                      className="border-[#0cff41] text-[#0cff41] hover:bg-green-50 w-full sm:w-auto"
                      startIcon={<DownloadIcon />}
                      onClick={() => handleExport(className)}
                      disabled={exportLoading}
                    >
                      {exportLoading ? 'Exporting...' : 'Export'}
                    </Button>
                  </div>
                </Paper>
              ))}
            </div>
          </Paper>
        </TabPanel>
      </div>

      {/* Edit Dialog */}
      <Dialog 
        open={editDialog.open} 
        onClose={() => setEditDialog({ open: false, type: '', data: null })}
        fullWidth
        maxWidth="sm"
        className="m-4"
      >
        <DialogTitle className="pb-2 border-b">
          Edit {editDialog.type}
        </DialogTitle>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogContent className="pt-4">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <TextField
                label="Name"
                {...register('name', { required: 'Name is required' })}
                error={!!errors.name}
                helperText={errors.name?.message}
                size="small"
              />
              {editDialog.type === 'student' ? (
                <>
                  <TextField
                    label="Class"
                    {...register('class', { required: 'Class is required' })}
                    error={!!errors.class}
                    helperText={errors.class?.message}
                    size="small"
                  />
                  <TextField
                    label="Roll Number"
                    {...register('rollNumber', { required: 'Roll number is required' })}
                    error={!!errors.rollNumber}
                    helperText={errors.rollNumber?.message}
                    size="small"
                  />
                </>
              ) : (
                <>
                  <TextField
                    label="Subject"
                    {...register('subject', { required: 'Subject is required' })}
                    error={!!errors.subject}
                    helperText={errors.subject?.message}
                    size="small"
                  />
                  <TextField
                    label="Contact"
                    {...register('contact', { required: 'Contact is required' })}
                    error={!!errors.contact}
                    helperText={errors.contact?.message}
                    size="small"
                  />
                </>
              )}
            </Box>
          </DialogContent>
          <DialogActions className="border-t p-4">
            <Button 
              onClick={() => setEditDialog({ open: false, type: '', data: null })}
              className="text-gray-600 hover:bg-gray-50"
              size="small"
            >
              Cancel
            </Button>
                            <Button 
                              type="submit" 
                              variant="contained"
                              className="bg-[#0cff41] hover:bg-[#0bdf39] text-white"
                              size="small"
                            >
                              Save Changes
                            </Button>
                          </DialogActions>
                        </form>
                      </Dialog>      {/* Delete Confirmation Dialog */}
      <Dialog 
        open={deleteDialog.open} 
        onClose={() => setDeleteDialog({ open: false, type: '', id: null })}
        fullWidth
        maxWidth="sm"
        className="m-4"
      >
        <DialogTitle className="border-b pb-2">Confirm Delete</DialogTitle>
        <DialogContent className="pt-4">
          <Typography variant="body1" className="text-gray-600">
            Are you sure you want to delete this {deleteDialog.type}? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions className="border-t p-4">
          <Button 
            onClick={() => setDeleteDialog({ open: false, type: '', id: null })}
            className="text-gray-600 hover:bg-gray-50"
            size="small"
          >
            Cancel
          </Button>
          <Button 
            onClick={handleDelete} 
            variant="contained" 
            className="bg-red-500 hover:bg-red-600 text-white"
            size="small"
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Profile Modal */}
      <ProfileModal 
        open={profileDialog} 
        onClose={() => setProfileDialog(false)} 
        user={user}
      />
    </div>
  );
};

export default Headteacher;