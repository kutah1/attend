/**
 * Local Backup Service
 *
 * Provides methods for generating and restoring backups from local IndexedDB data
 * Supports offline-first approach for backup/restore operations
 */

import dbService, { STORES } from './dbService';
import { toast } from 'sonner';
import { createObjectCsvStringifier } from 'csv-writer';

const localBackupService = {
  /**
   * Generate CSV backup from local IndexedDB data
   * @param {string} classId - Class ID
   * @returns {Promise<Blob>} CSV file as a Blob
   */
  generateCsvBackup: async (classId) => {
    try {
      // Fetch all attendance records for the class from local IndexedDB
      const localAttendanceRecords = await dbService.queryByIndex(
        STORES.ATTENDANCE,
        'class_id',
        classId
      );

      // Fetch all students locally to get full names
      const localStudents = await dbService.getAll(STORES.STUDENTS);
      const studentMap = new Map(localStudents.map(s => [s.student_code, s]));

      // Fetch all teachers locally to get full names
      const localTeachers = await dbService.getAll(STORES.TEACHERS);
      const teacherMap = new Map(localTeachers.map(t => [t.teacher_code, t]));

      // Format data for CSV export
      const csvData = localAttendanceRecords.map(record => {
        const student = studentMap.get(record.student_code);
        const teacher = teacherMap.get(record.teacher_code);
        return {
          date: record.date,
          student_code: record.student_code,
          student_name: student ? `${student.first_name} ${student.last_name}` : 'Unknown',
          status: record.status,
          marked_by_code: record.teacher_code,
          marked_by_name: teacher ? teacher.full_name : 'Unknown',
          notes: record.notes || '',
          local_updated_at: record.local_updated_at,
        };
      });

      // Define CSV headers
      const csvStringifier = createObjectCsvStringifier({
        header: [
          { id: 'date', title: 'DATE' },
          { id: 'student_code', title: 'STUDENT_CODE' },
          { id: 'student_name', title: 'STUDENT_NAME' },
          { id: 'status', title: 'STATUS' },
          { id: 'marked_by_code', title: 'MARKED_BY_CODE' },
          { id: 'marked_by_name', title: 'MARKED_BY_NAME' },
          { id: 'notes', title: 'NOTES' },
          { id: 'local_updated_at', title: 'LOCAL_UPDATED_AT' },
        ],
      });

      const headerString = csvStringifier.getHeaderString();
      const recordsString = csvStringifier.stringifyRecords(csvData);

      return new Blob([headerString + recordsString], { type: 'text/csv;charset=utf-8;' });
    } catch (error) {
      console.error('Error generating local CSV backup:', error);
      toast.error('Failed to generate local backup.');
      throw error;
    }
  },

  /**
   * Restore backup from CSV to local IndexedDB
   * @param {Object} options - Options object
   * @param {string} options.csv - CSV content string
   * @param {string} options.school_id - School ID
   * @returns {Promise<Object>} Restore summary
   */
  restoreBackup: async ({ csv, school_id }) => {
    try {
      const records = [];

      // Split CSV into lines and parse
      const lines = csv.split('\n');
      const headers = lines[0].split(',').map(header => header.trim());
      
      // Parse each line after headers
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line) {
          const values = line.split(',').map(value => value.trim());
          const record = {};
          headers.forEach((header, index) => {
            record[header] = values[index];
          });
          records.push(record);
        }
      }

      let importedCount = 0;
      for (const record of records) {
        // Assuming CSV headers match IndexedDB fields or can be mapped
        // This is a simplified example, real implementation would need robust mapping and validation
        const attendanceData = {
          student_code: record.STUDENT_CODE,
          date: record.DATE,
          status: record.STATUS,
          teacher_code: record.MARKED_BY_CODE,
          notes: record.NOTES,
          school_id: school_id,
          local_updated_at: record.LOCAL_UPDATED_AT || new Date().toISOString(),
          synced: false, // Mark as not synced, will be pushed by syncWorker
        };

        // Check if record already exists locally
        const existingRecord = await dbService.queryByIndex(
          STORES.ATTENDANCE,
          'composite',
          [attendanceData.student_code, attendanceData.date]
        );

        if (existingRecord.length > 0) {
          // Update existing record
          await dbService.put(
            STORES.ATTENDANCE,
            {
              ...existingRecord[0],
              ...attendanceData,
              id: existingRecord[0].id, // Preserve existing local ID
            }
          );
        } else {
          // Add new record
          await dbService.add(STORES.ATTENDANCE, attendanceData);
        }
        importedCount++;
      }

      toast.success(`Successfully restored ${importedCount} attendance records locally.`);
      return { success: true, imported: importedCount };
    } catch (error) {
      console.error('Error restoring local backup:', error);
      toast.error('Failed to restore local backup.');
      throw error;
    }
  },
};

export default localBackupService;