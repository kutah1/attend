import React, { useState } from 'react';
import { toast } from 'sonner';
import Papa from 'papaparse';
import { format } from 'date-fns';
import { db } from '../../db';
import ErrorHandler from '../../utils/errorHandler';

const CSVExporter = ({
  type, // 'attendance', 'students', 'teachers', or 'classes'
  schoolId,
  classId, // Optional, for teacher exports
  startDate, // Optional, for attendance exports
  endDate, // Optional, for attendance exports
  isHeadteacher // Boolean to determine export scope
}) => {
  const [isLoading, setIsLoading] = useState(false);

  const fetchAttendanceData = async () => {
    try {
      let query = db.attendance
        .where('school_id')
        .equals(schoolId)
        .and(record => !record.is_deleted);

      // For teachers, filter by class
      if (!isHeadteacher && classId) {
        query = query.and(record => record.class_id === classId);
      }
      
      // Add date range filter if provided
      if (startDate && endDate) {
        query = query.and(record => {
          const recordDate = new Date(record.date);
          return recordDate >= new Date(startDate) && 
                 recordDate <= new Date(endDate);
        });
      }

      const records = await query.toArray();
      
      // Get student and teacher data for the records
      const studentIds = [...new Set(records.map(r => r.student_code))];
      const teacherIds = [...new Set(records.map(r => r.teacher_code))];
      
      const studentMap = await db.students_local
        .where('student_code')
        .anyOf(studentIds)
        .toArray()
        .then(list => Object.fromEntries(list.map(s => [s.student_code, s])));
        
      const teacherMap = await db.teachers_local
        .where('teacher_code')
        .anyOf(teacherIds)
        .toArray()
        .then(list => Object.fromEntries(list.map(t => [t.teacher_code, t])));

      // Transform records for export
      return records.map(record => ({
        'Date': format(new Date(record.date), 'yyyy-MM-dd'),
        'Student Code': record.student_code,
        'Student Name': studentMap[record.student_code] 
          ? `${studentMap[record.student_code].first_name} ${studentMap[record.student_code].last_name}`
          : 'Unknown Student',
        'Class': record.class_id,
        'Status': record.status,
        'Notes': record.notes || '',
        'Marked By': teacherMap[record.teacher_code]
          ? `${teacherMap[record.teacher_code].first_name} ${teacherMap[record.teacher_code].last_name}`
          : 'Unknown Teacher',
        'Last Updated': format(new Date(record.local_updated_at), 'yyyy-MM-dd HH:mm:ss'),
        'Sync Status': record.needs_sync ? 'Pending Sync' : 'Synced'
      }));
    } catch (error) {
      throw error;
    }
  };

  const fetchStudentData = async () => {
    // For teachers, only show their class students
    let query = db.students_local
      .where('school_id')
      .equals(schoolId)
      .and(record => !record.is_deleted);

    if (!isHeadteacher && classId) {
      query = query.and(record => record.class_id === classId);
    }

    const students = await query.toArray();

    // Get class info for each student
    const classIds = [...new Set(students.map(s => s.class_id))];
    const classMap = await db.classes
      .where('id')
      .anyOf(classIds)
      .toArray()
      .then(list => Object.fromEntries(list.map(c => [c.id, c])));

    // Transform records for export
    return students.map(student => ({
      'Student Code': student.student_code,
      'First Name': student.first_name,
      'Last Name': student.last_name,
      'Class': classMap[student.class_id]?.name || 'Unknown Class',
      'Status': student.status || 'Active',
      'Enrolled Date': student.enrolled_at ? format(new Date(student.enrolled_at), 'yyyy-MM-dd') : '',
      'Sync Status': student.needs_sync ? 'Pending Sync' : 'Synced',
      'Last Updated': format(new Date(student.local_updated_at), 'yyyy-MM-dd HH:mm:ss')
    }));
  };

  const fetchTeacherData = async () => {
    if (!isHeadteacher) {
      throw new Error('Only headteachers can export teacher data');
    }

    const teachers = await db.teachers_local
      .where('school_id')
      .equals(schoolId)
      .and(record => !record.is_deleted)
      .toArray();

    // Transform records for export
    return teachers.map(teacher => ({
      'Teacher Code': teacher.teacher_code,
      'First Name': teacher.first_name,
      'Last Name': teacher.last_name,
      'Email': teacher.email,
      'Role': teacher.role,
      'Department': teacher.department || '',
      'Approved': teacher.approved ? 'Yes' : 'No',
      'Sync Status': teacher.needs_sync ? 'Pending Sync' : 'Synced',
      'Last Updated': format(new Date(teacher.local_updated_at), 'yyyy-MM-dd HH:mm:ss')
    }));
  };

  const fetchClassData = async () => {
    const classes = await db.classes
      .where('school_id')
      .equals(schoolId)
      .and(record => !record.is_deleted)
      .toArray();

    // Get student counts per class
    const studentCounts = await Promise.all(
      classes.map(async cls => ({
        classId: cls.id,
        count: await db.students_local
          .where('class_id')
          .equals(cls.id)
          .and(s => !s.is_deleted)
          .count()
      }))
    ).then(counts => Object.fromEntries(counts.map(c => [c.classId, c.count])));

    // Transform records for export
    return classes.map(cls => ({
      'Class ID': cls.id,
      'Name': cls.name,
      'Student Count': studentCounts[cls.id] || 0,
      'Sync Status': cls.needs_sync ? 'Pending Sync' : 'Synced',
      'Created At': format(new Date(cls.created_at), 'yyyy-MM-dd'),
      'Last Updated': format(new Date(cls.local_updated_at), 'yyyy-MM-dd HH:mm:ss')
    }));
  };

  const handleExport = async () => {
    setIsLoading(true);

    try {
      let data;
      switch (type) {
        case 'attendance':
          data = await fetchAttendanceData();
          break;
        case 'students':
          data = await fetchStudentData();
          break;
        case 'teachers':
          data = await fetchTeacherData();
          break;
        case 'classes':
          data = await fetchClassData();
          break;
        default:
          throw new Error('Invalid export type');
      }

      if (data.length === 0) {
        toast.info('No data available to export');
        return;
      }

      // Convert to CSV
      const csv = Papa.unparse(data);
      
      // Create download link
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      
      link.setAttribute('href', url);
      link.setAttribute('download', `${type}_export_${format(new Date(), 'yyyy-MM-dd')}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success('Export completed successfully');
    } catch (error) {
      ErrorHandler.handle(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={isLoading}
      className={`inline-flex items-center px-4 py-2 rounded-md text-sm font-medium ${
        isLoading 
          ? 'bg-gray-300 cursor-not-allowed' 
          : 'bg-green-600 hover:bg-green-700 text-white'
      }`}
    >
      {isLoading ? (
        <>
          <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Exporting...
        </>
      ) : (
        <>
          <svg className="-ml-1 mr-2 h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Export {type}
        </>
      )}
    </button>
  );
};

export default CSVExporter;