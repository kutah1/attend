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
import useAuthStore from '../../../stores/authStore';
import { useStudents, useTeachers, useClasses, useAttendance } from '../../../hooks/useDexie';
import PendingApprovalsTab from './PendingApprovalsTab';
import CSVImporter from '../../shared/CSVImporter';

// TabPanel component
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

  const [activeTab, setActiveTab] = useState(0);
  const [editDialog, setEditDialog] = useState({ open: false, type: '', data: null });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, type: '', id: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [profileMenu, setProfileMenu] = useState(null);
  const [profileDialog, setProfileDialog] = useState(false);
  const [importDialog, setImportDialog] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [reportModal, setReportModal] = useState({ open: false, classData: null });
  const [reportData, setReportData] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportDateRange, setReportDateRange] = useState({
    startDate: new Date(new Date().setDate(new Date().getDate() - 30)),
    endDate: new Date(),
  });

  const students = useStudents(schoolId) || [];
  const teachers = useTeachers(schoolId) || [];
  const classes = useClasses(schoolId) || [];

  const handleProfileMenuClick = (event) => setProfileMenu(event.currentTarget);
  const handleProfileMenuClose = () => setProfileMenu(null);

  const handleLogout = () => {
    authLogout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
    setSearchQuery('');
  };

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

  const handleEdit = (type, data) => {
    setEditDialog({ open: true, type, data });
    reset(data);
  };

  const handleDeleteConfirm = (type, id) => {
    setDeleteDialog({ open: true, type, id });
  };

  // ✅ Fixed Attendance Report Logic
  const generateReportForClass = async (classId, startDate, endDate) => {
    setReportLoading(true);
    try {
      // Get all students in the class
      const classStudents = await db.students_local
        .where('class_id').equals(classId)
        .and(s => !s.is_deleted)
        .toArray();

      if (classStudents.length === 0) {
        setReportData([]);
        toast.info("No students found for this class.");
        setReportLoading(false);
        return;
      }

      // Convert dates to comparable strings
      const start = startDate.toISOString().split('T')[0];
      const end = endDate.toISOString().split('T')[0];

      // Get attendance records for students in this class & date range
      const allAttendance = await db.attendance
        .filter(r =>
          r.class_id === classId &&
          !r.is_deleted &&
          r.date >= start &&
          r.date <= end
        )
        .toArray();

      // Group by student
      const attendanceByStudent = {};
      allAttendance.forEach(record => {
        if (!attendanceByStudent[record.student_code]) {
          attendanceByStudent[record.student_code] = [];
        }
        attendanceByStudent[record.student_code].push(record);
      });

      // Unique attendance days
      const uniqueDates = Array.from(new Set(allAttendance.map(r => r.date)));
      const totalDays = uniqueDates.length;

      const data = classStudents.map(student => {
        const studentRecords = attendanceByStudent[student.student_code] || [];
        const presentCount = studentRecords.filter(r => r.status?.toLowerCase() === 'present').length;
        const absentCount = totalDays - presentCount;
        const percentage = totalDays > 0 ? Math.round((presentCount / totalDays) * 100) : 0;

        return {
          student_code: student.student_code,
          first_name: student.first_name,
          last_name: student.last_name,
          totalDays,
          present: presentCount,
          absent: absentCount,
          percentage,
        };
      });

      setReportData(data);
    } catch (error) {
      console.error("Error generating report:", error);
      toast.error("Failed to generate attendance report.");
    } finally {
      setReportLoading(false);
    }
  };

  const handleOpenReportModal = (classData) => {
    setReportModal({ open: true, classData });
    const { startDate, endDate } = reportDateRange;
    generateReportForClass(classData.id, startDate, endDate);
  };

  const handleCloseReportModal = () => {
    setReportModal({ open: false, classData: null });
    setReportData([]);
  };

  const handleDateChangeAndRegenerate = (newStartDate, newEndDate) => {
    const range = { startDate: newStartDate, endDate: newEndDate };
    setReportDateRange(range);
    if (reportModal.classData) {
      generateReportForClass(reportModal.classData.id, range.startDate, range.endDate);
    }
  };

  const handleExportReport = () => {
    if (reportData.length === 0) {
      toast.warning("No data to export.");
      return;
    }
    const headers = [
      { key: 'student_code', label: 'Student Code' },
      { key: 'first_name', label: 'First Name' },
      { key: 'last_name', label: 'Last Name' },
      { key: 'totalDays', label: 'Total School Days' },
      { key: 'present', label: 'Days Present' },
      { key: 'absent', label: 'Days Absent' },
      { key: 'percentage', label: 'Attendance %' },
    ];
    const filename = `attendance-report-${reportModal.classData.name}-${new Date().toISOString().split('T')[0]}.csv`;
    exportToCsv(reportData, filename, headers);
    toast.success("Report exported successfully.");
  };

  const handleExport = (dataType) => {
    setExportLoading(true);
    try {
      let dataToExport = [];
      let filename = "";
      let headers = [];

      if (dataType === "students") {
        dataToExport = students.map(({ className, ...rest }) => rest); // Exclude className as it's a derived field
        filename = `students-export-${new Date().toISOString().split("T")[0]}.csv`;
        headers = [
          { key: "student_code", label: "Student Code" },
          { key: "first_name", label: "First Name" },
          { key: "last_name", label: "Last Name" },
          { key: "class_id", label: "Class ID" },
          { key: "status", label: "Status" },
          { key: "enrolled_at", label: "Enrolled At" },
          { key: "created_at", label: "Created At" },
          { key: "updated_at", label: "Updated At" },
        ];
      } else if (dataType === "teachers") {
        dataToExport = teachers;
        filename = `teachers-export-${new Date().toISOString().split("T")[0]}.csv`;
        headers = [
          { key: "teacher_code", label: "Teacher Code" },
          { key: "first_name", label: "First Name" },
          { key: "last_name", label: "Last Name" },
          { key: "email", label: "Email" },
          { key: "role", label: "Role" },
          { key: "approved", label: "Approved" },
          { key: "created_at", label: "Created At" },
          { key: "updated_at", label: "Updated At" },
        ];
      } else {
        toast.error("Invalid export type.");
        return;
      }

      if (dataToExport.length === 0) {
        toast.warning(`No ${dataType} data to export.`);
        return;
      }

      exportToCsv(dataToExport, filename, headers);
      toast.success(`${dataType} exported successfully.`);
    } catch (error) {
      console.error("Error exporting CSV:", error);
      toast.error("Failed to export CSV.");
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
      const expectedStudentHeaders = ['student_code', 'first_name', 'last_name', 'class_id'];
      const expectedTeacherHeaders = ['teacher_code', 'first_name', 'last_name', 'email', 'role'];

      const csvHeaders = Object.keys(parsedData[0] || {});
      let expectedHeaders = [];
      let mappedData = [];
      const importErrors = [];

      // Prepare for class_id validation if importing students
      const classIdMap = new Set(classes.map(cls => cls.id));

      if (dataType === 'student') {
        expectedHeaders = expectedStudentHeaders;
        mappedData = parsedData.map((row, index) => {
          let classId = row.class_id || null;
          if (classId && !classIdMap.has(classId)) {
            importErrors.push(`Row ${index + 2}: Invalid class_id '${classId}'. Setting to null.`);
            classId = null;
          }
          return {
            student_code: row.student_code,
            first_name: row.first_name,
            last_name: row.last_name,
            class_id: classId,
            status: 'enrolled', // Headteacher direct import status
          };
        });
      } else if (dataType === 'teacher') {
        expectedHeaders = expectedTeacherHeaders;
        mappedData = parsedData.map(row => ({
          teacher_code: row.teacher_code,
          first_name: row.first_name,
          last_name: row.last_name,
          email: row.email,
          role: row.role || 'teacher',
          approved: true, // Headteacher direct import status
        }));
      } else {
        toast.error('Invalid import type.');
        return;
      }

      const missingHeaders = expectedHeaders.filter(header => !csvHeaders.includes(header));
      if (missingHeaders.length > 0) {
        toast.error(`Missing required headers for ${dataType} import: ${missingHeaders.join(', ')}.`);
        return;
      }

      if (!mappedData || mappedData.length === 0) {
        toast.error('No valid data found in the CSV file.');
        return;
      }

      const timestamp = new Date().toISOString();

      if (user.role === 'headteacher') {
        // Headteacher direct import
        if (dataType === 'student') {
          for (const studentData of mappedData) {
            const existingStudent = await db.students_local.where('student_code').equals(studentData.student_code).first();
            if (existingStudent) {
              await db.students_local.update(existingStudent.id, {
                first_name: studentData.first_name,
                last_name: studentData.last_name,
                class_id: studentData.class_id,
                status: studentData.status,
                local_updated_at: timestamp,
                needs_sync: 1,
              });
            } else {
              await db.students_local.add({
                id: crypto.randomUUID(),
                school_id: schoolId,
                student_code: studentData.student_code,
                first_name: studentData.first_name,
                last_name: studentData.last_name,
                class_id: studentData.class_id,
                status: studentData.status,
                is_deleted: 0,
                enrolled_at: timestamp,
                created_at: timestamp,
                local_updated_at: timestamp,
                needs_sync: 1,
              });
            }
          }
          if (importErrors.length > 0) {
            toast.warning(`Students imported with warnings: ${importErrors.join('; ')}`);
          } else {
            toast.success('Students imported directly by Headteacher.');
          }
        } else if (dataType === 'teacher') {
          for (const teacherData of mappedData) {
            const existingTeacher = await db.teachers_local.where('teacher_code').equals(teacherData.teacher_code).first();
            if (existingTeacher) {
              await db.teachers_local.update(existingTeacher.id, {
                first_name: teacherData.first_name,
                last_name: teacherData.last_name,
                email: teacherData.email,
                role: teacherData.role,
                approved: teacherData.approved,
                local_updated_at: timestamp,
                needs_sync: 1,
              });
            } else {
              await db.teachers_local.add({
                id: crypto.randomUUID(),
                school_id: schoolId,
                teacher_code: teacherData.teacher_code,
                first_name: teacherData.first_name,
                last_name: teacherData.last_name,
                email: teacherData.email,
                role: teacherData.role,
                approved: teacherData.approved,
                is_deleted: 0,
                created_at: timestamp,
                local_updated_at: timestamp,
                needs_sync: 1,
              });
            }
          }
          toast.success('Teachers imported directly by Headteacher.');
        }
      } else {
        // Regular teacher import (goes to staging for Headteacher approval)
        const importId = crypto.randomUUID();
        const status = importErrors.length > 0 ? 'error' : 'draft';
        const error_details = importErrors.length > 0 ? importErrors.join('; ') : null;

        await db.import_staging_local.add({
          id: importId,
          school_id: schoolId,
          upload_timestamp: timestamp,
          data_type: dataType,
          raw_data_json: JSON.stringify(mappedData),
          status: status,
          error_details: error_details,
          created_by: user.id,
          created_by_role: user.role,
        });
        if (status === 'error') {
          toast.error(`CSV data for ${dataType} staged with errors: ${error_details}`);
        } else {
          toast.success(`CSV data for ${dataType} staged for import.`);
        }
      }
    } catch (error) {
      console.error('Error processing CSV data:', error);
      toast.error(`Failed to process CSV data: ${error.message}`);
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

  const onSubmit = async (formData) => {
    try {
      const { type, data } = editDialog;
      const timestamp = new Date().toISOString();

      if (type === 'student') {
        await db.students_local.update(data.id, {
          ...formData,
          local_updated_at: timestamp,
          needs_sync: 1,
        });
      } else {
        await db.teachers_local.update(data.id, {
          ...formData,
          local_updated_at: timestamp,
          needs_sync: 1,
        });
      }

      toast.success(`${type} updated successfully`);
      setEditDialog({ open: false, type: '', data: null });
    } catch (error) {
      console.error('Update error:', error);
      toast.error(`Failed to update ${editDialog.type}`);
    }
  };

  const handleDelete = async () => {
    try {
      const { type, id } = deleteDialog;
      const timestamp = new Date().toISOString();

      if (type === 'student') {
        await db.students_local.update(id, {
          is_deleted: 1,
          local_updated_at: timestamp,
          needs_sync: 1,
        });
      } else {
        await db.teachers_local.update(id, {
          is_deleted: 1,
          local_updated_at: timestamp,
          needs_sync: 1,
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
  <div className="min-h-screen flex flex-col bg-gray-50">
    {/* Header */}
    <AppBar position="static" className="bg-white border-b shadow-sm">
      <Toolbar className="justify-between">
        <div className="flex items-center">
          <SchoolIcon sx={{ mr: 2 }} className="text-[#0cff41]" />
          <Typography
            variant="h6"
            className="font-bold text-[#0F172A] hidden sm:block"
          >
            Headteacher Dashboard
          </Typography>
        </div>
        <IconButton color="inherit" onClick={handleProfileMenuClick}>
          <AccountIcon />
        </IconButton>
      </Toolbar>
    </AppBar>

    {/* Profile Menu */}
    <Menu
      anchorEl={profileMenu}
      open={Boolean(profileMenu)}
      onClose={handleProfileMenuClose}
    >
      <MenuItem
        onClick={() => {
          setProfileDialog(true);
          handleProfileMenuClose();
        }}
      >
        <AccountIcon className="mr-2" /> Profile
      </MenuItem>
      <MenuItem onClick={handleLogout}>
        <LogoutIcon className="mr-2" /> Logout
      </MenuItem>
    </Menu>

    {/* Tabs Navigation */}
    <Box sx={{ borderBottom: 1, borderColor: "divider" }} className="bg-white">
      <Tabs
        value={activeTab}
        onChange={handleTabChange}
        variant="scrollable"
        scrollButtons
        allowScrollButtonsMobile
        className="px-2 sm:px-6"
        TabIndicatorProps={{
          style: { backgroundColor: "#0cff41" },
        }}
        sx={{
          "& .MuiTab-root": {
            color: "#0F172A",
            textTransform: "none",
            fontWeight: 500,
            "&.Mui-selected": {
              color: "#0cff41",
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

    {/* Tabs Content */}
    <div className="p-3 sm:p-4 md:p-6 flex-1">
      {/* Students */}
      <TabPanel value={activeTab} index={0}>
        <Paper className="p-3 sm:p-5 rounded-xl shadow-md">
          <div className="flex flex-col sm:flex-row justify-between gap-3 mb-6">
            <Typography variant="h5" className="font-semibold text-lg sm:text-2xl">
              Student Management
            </Typography>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outlined"
                onClick={() => handleImport("student")}
                className="border-[#0cff41] text-[#0cff41] hover:bg-green-50"
                startIcon={<UploadIcon />}
              >
                Import
              </Button>
              <Button
                variant="outlined"
                onClick={() => handleExport("students")}
                className="border-[#0cff41] text-[#0cff41] hover:bg-green-50"
                startIcon={<SaveIcon />}
              >
                Export
              </Button>
            </div>
          </div>

          <TextField
            placeholder="Search students..."
            variant="outlined"
            size="small"
            fullWidth
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon className="text-gray-400" />
                </InputAdornment>
              ),
            }}
            className="mb-4"
          />

          <TableContainer
            component={Paper}
            className="rounded-lg overflow-hidden border"
          >
            <Table size="small">
              <TableHead>
                <TableRow className="bg-gray-100">
                  <TableCell>First Name</TableCell>
                  <TableCell>Last Name</TableCell>
                  <TableCell>Class</TableCell>
                  <TableCell>Student Code</TableCell>
                  <TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((student) => (
                    <TableRow
                      key={student.id}
                      className="hover:bg-gray-50 transition"
                    >
                      <TableCell>{student.first_name}</TableCell>
                      <TableCell>{student.last_name}</TableCell>
                      <TableCell>{student.className}</TableCell>
                      <TableCell>{student.student_code}</TableCell>
                      <TableCell align="center">
                        <div className="flex justify-center gap-1">
                          <IconButton
                            onClick={() => handleEdit("student", student)}
                            size="small"
                            className="hover:bg-green-50"
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            onClick={() =>
                              handleDeleteConfirm("student", student.id)
                            }
                            size="small"
                            className="hover:bg-red-50"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} align="center" className="py-6">
                      <Typography color="text.secondary">
                        No students found.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </TabPanel>

      {/* Teachers */}
      <TabPanel value={activeTab} index={1}>
        <Paper className="p-3 sm:p-5 rounded-xl shadow-md">
          <div className="flex flex-col sm:flex-row justify-between gap-3 mb-6">
            <Typography variant="h5" className="font-semibold text-lg sm:text-2xl">
              Teacher Management
            </Typography>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outlined"
                onClick={() => handleImport("teacher")}
                className="border-[#0cff41] text-[#0cff41] hover:bg-green-50"
                startIcon={<UploadIcon />}
              >
                Import
              </Button>
              <Button
                variant="outlined"
                onClick={() => handleExport("teachers")}
                className="border-[#0cff41] text-[#0cff41] hover:bg-green-50"
                startIcon={<SaveIcon />}
              >
                Export
              </Button>
            </div>
          </div>

          <TextField
            placeholder="Search teachers..."
            variant="outlined"
            size="small"
            fullWidth
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon className="text-gray-400" />
                </InputAdornment>
              ),
            }}
            className="mb-4"
          />

          <TableContainer
            component={Paper}
            className="rounded-lg overflow-hidden border"
          >
            <Table size="small">
              <TableHead>
                <TableRow className="bg-gray-100">
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredTeachers.length > 0 ? (
                  filteredTeachers.map((teacher) => (
                    <TableRow
                      key={teacher.id}
                      className="hover:bg-gray-50 transition"
                    >
                      <TableCell>
                        {teacher.first_name} {teacher.last_name}
                      </TableCell>
                      <TableCell>{teacher.email}</TableCell>
                      <TableCell>{teacher.role}</TableCell>
                      <TableCell align="center">
                        <div className="flex justify-center gap-1">
                          <IconButton
                            onClick={() => handleEdit("teacher", teacher)}
                            size="small"
                            className="hover:bg-green-50"
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                          <IconButton
                            onClick={() =>
                              handleDeleteConfirm("teacher", teacher.id)
                            }
                            size="small"
                            className="hover:bg-red-50"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} align="center" className="py-6">
                      <Typography color="text.secondary">
                        No teachers found.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </TabPanel>

      {/* Attendance Reports */}
      <TabPanel value={activeTab} index={2}>
        <Paper className="p-3 sm:p-5 rounded-xl shadow-md">
          <Typography variant="h5" className="font-semibold text-lg sm:text-2xl mb-4">
            Attendance Reports
          </Typography>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((cls) => {
              const classTeacher = teachers.find((t) => t.class_id === cls.id);
              return (
                <Paper
                  key={cls.id}
                  className="p-4 rounded-lg shadow-sm hover:shadow-md transition bg-white"
                >
                  <Typography variant="h6" className="mb-2 text-[#0F172A]">
                    {cls.name}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    className="mb-3"
                  >
                    Teacher:{" "}
                    {classTeacher
                      ? `${classTeacher.first_name} ${classTeacher.last_name}`
                      : "Not Assigned"}
                  </Typography>
                  <Button
                    fullWidth
                    variant="outlined"
                    className="border-[#0cff41] text-[#0cff41] hover:bg-green-50"
                    onClick={() => handleOpenReportModal(cls)}
                  >
                    View Report
                  </Button>
                </Paper>
              );
            })}
          </div>
        </Paper>
      </TabPanel>

      {/* Staging */}
      <TabPanel value={activeTab} index={3}>
        <PendingApprovalsTab />
      </TabPanel>
    </div>

    {/* CSV Importer Dialog */}
    <CSVImporter
      open={importDialog}
      onClose={() => setImportDialog(false)}
      onImport={(parsedData) => {
        handleImportData(parsedData, currentImportType);
        setImportDialog(false);
      }}
    />

    {/* Attendance Report Modal */}
    <Dialog open={reportModal.open} onClose={handleCloseReportModal} fullWidth maxWidth="lg">
      <DialogTitle className="border-b pb-2 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
        <Typography variant="h6">
          Attendance Report: {reportModal.classData?.name}
        </Typography>
        <Button
          variant="contained"
          startIcon={<DownloadIcon />}
          onClick={handleExportReport}
          className="bg-[#0cff41] hover:bg-[#0bdf39] text-white"
        >
          Export CSV
        </Button>
      </DialogTitle>
      <DialogContent>
        <Box className="flex flex-col sm:flex-row gap-3 my-3">
          <TextField
            label="Start Date"
            type="date"
            fullWidth
            value={reportDateRange.startDate.toISOString().split("T")[0]}
            onChange={(e) =>
              handleDateChangeAndRegenerate(
                new Date(e.target.value),
                reportDateRange.endDate
              )
            }
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label="End Date"
            type="date"
            fullWidth
            value={reportDateRange.endDate.toISOString().split("T")[0]}
            onChange={(e) =>
              handleDateChangeAndRegenerate(
                reportDateRange.startDate,
                new Date(e.target.value)
              )
            }
            InputLabelProps={{ shrink: true }}
          />
        </Box>

        {reportLoading ? (
          <Box className="flex justify-center py-6">
            <CircularProgress />
          </Box>
        ) : reportData.length === 0 ? (
          <Typography align="center" color="text.secondary" className="py-6">
            No attendance data available for this period.
          </Typography>
        ) : (
          <TableContainer component={Paper} className="rounded-lg overflow-auto">
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Student Code</TableCell>
                  <TableCell>First Name</TableCell>
                  <TableCell>Last Name</TableCell>
                  <TableCell>Total Days</TableCell>
                  <TableCell>Present</TableCell>
                  <TableCell>Absent</TableCell>
                  <TableCell>Attendance %</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {reportData.map((row) => (
                  <TableRow key={row.student_code}>
                    <TableCell>{row.student_code}</TableCell>
                    <TableCell>{row.first_name}</TableCell>
                    <TableCell>{row.last_name}</TableCell>
                    <TableCell>{row.totalDays}</TableCell>
                    <TableCell>{row.present}</TableCell>
                    <TableCell>{row.absent}</TableCell>
                    <TableCell>
                      <Box
                        className="flex items-center gap-2"
                        sx={{
                          color:
                            row.percentage >= 90
                              ? "success.main"
                              : row.percentage >= 70
                              ? "warning.main"
                              : "error.main",
                        }}
                      >
                        <CircularProgress
                          variant="determinate"
                          value={row.percentage}
                          size={28}
                          thickness={5}
                          color="inherit"
                        />
                        <Typography variant="body2">
                          {row.percentage}%
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleCloseReportModal}>Close</Button>
      </DialogActions>
    </Dialog>
  </div>

);
}


export default Headteacher;