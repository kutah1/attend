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
  Upload as UploadIcon,
  LogoutRounded as LogoutIcon,
  AccountCircle as AccountIcon,
  Settings as SettingsIcon,
} from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { db } from '../../../db';
import { exportToCsv } from '../../../utils/exportUtils';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import ProfileModal from '../../shared/ProfileModal';
import useAuthStore from '../../../stores/authStore';
import { useStudents, useTeachers, useClasses, useAttendance } from '../../../hooks/useDexie';
import CSVImporter from '../../shared/CSVImporter';
import PendingApprovalsTab from './PendingApprovalsTab';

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
  const { user, logout: authLogout, schoolId } = useAuthStore();
  
  // State management
  const [activeTab, setActiveTab] = useState(0);
  const [editDialog, setEditDialog] = useState({ open: false, type: '', data: null });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, type: '', id: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [profileMenu, setProfileMenu] = useState(null);
  const [profileDialog, setProfileDialog] = useState(false);
  const [importDialog, setImportDialog] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  // Get user's school ID from auth store
  // const schoolId = user?.profile?.school_id; // Old incorrect line

  // Use Dexie hooks for live data
  const students = useStudents(schoolId) || [];
  const teachers = useTeachers(schoolId) || [];
  const classes = useClasses(schoolId) || [];
  const currentDate = new Date().toISOString().split('T')[0];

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
    (student.first_name && student.first_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (student.last_name && student.last_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (student.className && student.className.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (student.student_code && student.student_code.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredTeachers = teachers.filter(teacher =>
    (teacher.first_name && teacher.first_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (teacher.last_name && teacher.last_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (teacher.email && teacher.email.toLowerCase().includes(searchQuery.toLowerCase()))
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
  const handleExport = async (classId) => {
    try {
      setExportLoading(true);

      // Get attendance records for the class
      const classStudents = await db.students_local
        .where('class_id')
        .equals(classId)
        .and(s => !s.is_deleted)
        .toArray();

      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      const startDate = startOfMonth.toISOString().split('T')[0];
      const endDate = new Date().toISOString().split('T')[0];

      // Get attendance records
      const attendanceRecords = await db.attendance
        .where('class_id')
        .equals(classId)
        .and(r => !r.is_deleted)
        .and(r => r.date >= startDate && r.date <= endDate)
        .toArray();

      // Get class teacher
      const classTeacher = await db.teachers_local
        .where('class_id')
        .equals(classId)
        .and(t => !t.is_deleted)
        .first();
      
      const reportData = await Promise.all(classStudents.map(async student => {
        const studentAttendance = attendanceRecords.filter(a => a.student_code === student.student_code);
        const presentCount = studentAttendance.filter(a => a.status === 'present').length;
        const totalDays = studentAttendance.length;
        
        return {
          studentCode: student.student_code,
          name: `${student.first_name} ${student.last_name}`,
          totalClasses: totalDays,
          present: presentCount,
          absent: totalDays - presentCount,
          percentage: totalDays ? Math.round((presentCount / totalDays) * 100) : 0,
          teacher: classTeacher ? `${classTeacher.first_name} ${classTeacher.last_name}` : 'Not Assigned'
        };
      }));

      const headers = [
        { key: 'studentCode', label: 'Student Code' },
        { key: 'name', label: 'Student Name' },
        { key: 'totalClasses', label: 'Total Classes' },
        { key: 'present', label: 'Present' },
        { key: 'absent', label: 'Absent' },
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

  const [currentImportType, setCurrentImportType] = useState(null);

  const handleImport = (dataType) => {
    setCurrentImportType(dataType);
    setImportDialog(true);
  };

  const handleImportData = async (parsedData, dataType) => {
    try {
      // Define expected headers based on db.js local schema
      const expectedStudentHeaders = ['student_code', 'first_name', 'last_name', 'class_id'];
      const expectedTeacherHeaders = ['teacher_code', 'first_name', 'last_name', 'email', 'role'];

      const csvHeaders = Object.keys(parsedData[0] || {});
      let expectedHeaders = [];
      let mappedData = [];

      if (dataType === 'student') {
        expectedHeaders = expectedStudentHeaders;
        mappedData = parsedData.map(row => ({
          student_code: row.student_code,
          first_name: row.first_name,
          last_name: row.last_name,
          class_id: row.class_id || null, // class_id can be optional
        }));
      } else if (dataType === 'teacher') {
        expectedHeaders = expectedTeacherHeaders;
        mappedData = parsedData.map(row => ({
          teacher_code: row.teacher_code,
          first_name: row.first_name,
          last_name: row.last_name,
          email: row.email,
          role: row.role || 'teacher', // Default to 'teacher' if not provided
        }));
      } else {
        toast.error('Invalid import type.');
        return;
      }

      // 1. Local Header Validation
      const missingHeaders = expectedHeaders.filter(header => !csvHeaders.includes(header));
      if (missingHeaders.length > 0) {
        toast.error(`Missing required headers for ${dataType} import: ${missingHeaders.join(', ')}. Please ensure your CSV matches the expected format.`);
        return;
      }

      if (!mappedData || mappedData.length === 0) {
        toast.error('No valid data found in the CSV file after parsing.');
        return;
      }

      // 2. Stage Data
      const importId = `import_${Date.now()}`;
      await db.import_staging_local.add({
        id: importId,
        school_id: schoolId,
        upload_timestamp: new Date().toISOString(),
        data_type: dataType, // Now dynamic
        raw_data_json: JSON.stringify(mappedData), // Store mapped data
        status: 'draft',
        created_by: user.id,
        created_by_role: user.role, // Add user role
      });
      toast.success(`CSV data for ${dataType} staged for import. Please review and sync.`);
    } catch (error) {
      console.error('Error staging CSV data to Dexie:', error);
      toast.error(`Failed to stage CSV data: ${error.message}`);
    }
  };

  const handleApproveImport = async (id) => {
    try {
      await db.import_staging_local.update(id, { status: 'pending_sync' });
      toast.success('Import approved and queued for sync.');
    } catch (error) {
      console.error('Error approving import:', error);
      toast.error('Failed to approve import.');
    }
  };

  const handleRejectImport = async (id) => {
    try {
      await db.import_staging_local.delete(id);
      toast.success('Import rejected.');
    } catch (error) {
      console.error('Error rejecting import:', error);
      toast.error('Failed to reject import.');
    }
  };

  // Handle form submission for edit
  const onSubmit = async (formData) => {
    try {
      const { type, data } = editDialog;
      const timestamp = new Date().toISOString();
      
      if (type === 'student') {
        await db.students_local.update(data.student_code, {
          ...formData,
          local_updated_at: timestamp,
          needs_sync: 1
        });
      } else {
        await db.teachers_local.update(data.teacher_code, {
          ...formData,
          local_updated_at: timestamp,
          needs_sync: 1
        });
      }
      
      toast.success(`${type} updated successfully`);
      setEditDialog({ open: false, type: '', data: null });
    } catch (error) {
      console.error('Update error:', error);
      toast.error(`Failed to update ${editDialog.type}`);
    }
  };

  // Handle delete
  const handleDelete = async () => {
    try {
      const { type, id } = deleteDialog;
      const timestamp = new Date().toISOString();
      
      if (type === 'student') {
        await db.students_local.update(id, {
          is_deleted: 1,
          local_updated_at: timestamp,
          needs_sync: 1
        });
      } else {
        await db.teachers_local.update(id, {
          is_deleted: 1,
          local_updated_at: timestamp,
          needs_sync: 1
        });
      }
      
      toast.success(`${type} deleted successfully`);
      setDeleteDialog({ open: false, type: '', id: null });
    } catch (error) {
      console.error('Delete error:', error);
      toast.error(`Failed to delete ${deleteDialog.type}`);
    }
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
          <Tab label="Staging" />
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
              <div className="flex gap-2">
                <Button
                  variant="outlined"
                  onClick={() => handleImport('student')}
                  className="border-[#0cff41] text-[#0cff41] hover:bg-green-50"
                  startIcon={<UploadIcon />}
                >
                  Import Students
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => handleExport(activeTab === 2 ? null : students[0]?.class)}
                  className="border-[#0cff41] text-[#0cff41] hover:bg-green-50"
                  startIcon={<SaveIcon />}
                  disabled={exportLoading}
                >
                  Export Students
                </Button>
              </div>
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
                      <TableCell className="font-semibold">First Name</TableCell>
                      <TableCell className="font-semibold">Last Name</TableCell>
                      <TableCell className="font-semibold">Student Code</TableCell>
                      <TableCell className="font-semibold">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredStudents.map((student) => (
                      <TableRow key={student.id} className="hover:bg-gray-50">
                        <TableCell className="font-medium">{student.first_name}</TableCell>
                        <TableCell className="font-medium">{student.last_name}</TableCell>
                        <TableCell>{student.className}</TableCell>
                        <TableCell>{student.student_code}</TableCell>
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
              <div className="flex gap-2">
                <Button
                  variant="outlined"
                  onClick={() => handleImport('teacher')}
                  className="border-[#0cff41] text-[#0cff41] hover:bg-green-50"
                  startIcon={<UploadIcon />}
                >
                  Import Teachers
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => handleExport(activeTab === 2 ? null : students[0]?.class)}
                  className="border-[#0cff41] text-[#0cff41] hover:bg-green-50"
                  startIcon={<SaveIcon />}
                  disabled={exportLoading}
                >
                  Export Teachers
                </Button>
              </div>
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
                      <TableCell className="font-semibold">Email</TableCell>
                      <TableCell className="font-semibold">Role</TableCell>
                      <TableCell className="font-semibold">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredTeachers.map((teacher) => (
                      <TableRow key={teacher.id} className="hover:bg-gray-50">
                        <TableCell className="font-medium">{`${teacher.first_name} ${teacher.last_name}`}</TableCell>
                        <TableCell>{teacher.email}</TableCell>
                        <TableCell>{teacher.role}</TableCell>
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
              {classes.map((cls) => {
                const classTeacher = teachers.find(t => t.class_id === cls.id);
                return (
                  <Paper key={cls.id} className="p-3 sm:p-4 rounded-lg hover:shadow-md transition-shadow">
                    <Typography variant="h6" className="mb-2">{cls.name}</Typography>
                    <div className="flex flex-col sm:flex-row justify-between gap-3 sm:items-center">
                      <div>
                        <Typography variant="body2" color="textSecondary">
                          Teacher: {classTeacher 
                            ? `${classTeacher.first_name} ${classTeacher.last_name}`
                            : 'Not Assigned'}
                        </Typography>
                        <Typography variant="body2" color="textSecondary">
                          Last Updated: {formatDate(new Date(cls.local_updated_at))}
                        </Typography>
                      </div>
                      <Button
                        variant="outlined"
                        className="border-[#0cff41] text-[#0cff41] hover:bg-green-50 w-full sm:w-auto"
                        startIcon={<DownloadIcon />}
                        onClick={() => handleExport(cls.id)}
                        disabled={exportLoading}
                      >
                        {exportLoading ? 'Exporting...' : 'Export'}
                      </Button>
                    </div>
                  </Paper>
                );
              })}
            </div>
          </Paper>
        </TabPanel>

        {/* Staging Tab */}
        <TabPanel value={activeTab} index={3}>
          <PendingApprovalsTab />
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

      <CSVImporter
        open={importDialog}
        onClose={() => setImportDialog(false)}
        onImport={(data) => handleImportData(data, currentImportType)}
      />
    </div>
  );
};

export default Headteacher;