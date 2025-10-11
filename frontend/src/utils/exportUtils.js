// Helper function to convert array to CSV
const arrayToCSV = (data, headers) => {
  // Create header row
  const headerRow = headers.map(header => header.label).join(',');
  
  // Create data rows
  const rows = data.map(item => 
    headers.map(header => {
      const value = item[header.key];
      // Handle values that might contain commas
      return typeof value === 'string' && value.includes(',') 
        ? `"${value}"`
        : value;
    }).join(',')
  );

  // Combine header and data rows
  return [headerRow, ...rows].join('\n');
};

export const exportToCsv = async (data, filename, headers) => {
  try {
    // Convert data to CSV string
    const csvContent = arrayToCSV(data, headers);
    
    // Create blob with CSV content
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    
    // Create download link
    const link = document.createElement('a');
    if (link.download !== undefined) {
      // Browser supports HTML5 download attribute
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error exporting CSV:', error);
    return false;
  }
};

export const generateAttendanceReport = (classId, attendance, students, teacher) => {
  const reportData = students
    .filter(student => student.class === classId)
    .map(student => {
      const attendanceCount = attendance.filter(
        record => record.studentId === student.id && record.status === 'present'
      ).length;

      return {
        rollNumber: student.rollNumber,
        name: student.name,
        totalClasses: attendance.length,
        present: attendanceCount,
        percentage: Math.round((attendanceCount / attendance.length) * 100),
        teacher: teacher.name
      };
    });

  return reportData;
};