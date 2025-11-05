
import { db } from '../db';
import useStagingStore from '../stores/stagingStore';
import { liveQuery } from 'dexie';

import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../utils/supabaseClient';
const processStagingData = async () => {
  const setStatus = useStagingStore.getState().setStatus;
  const setError = useStagingStore.getState().setError;

  const stagingEntries = await db.import_staging_local
    .where('status')
    .equals('pending_sync')
    .toArray();

  if (stagingEntries.length === 0) {
    return;
  }

  setStatus('processing');

  for (const entry of stagingEntries) {
    try {
      const data = JSON.parse(entry.raw_data_json);
      const dataWithIds = data.map(item => ({ ...item, id: uuidv4() }));

      switch (entry.data_type) {
        case 'student':
        case 'local_student':
        case 'local_student_data':
          for (const studentData of dataWithIds) {
            const existingStudent = await db.students_local.where('student_code').equals(studentData.student_code).first();
            if (existingStudent) {
              // Update existing student, preserving original id and PII if not provided in new data
              await db.students_local.update(existingStudent.id, {
                ...studentData,
                id: existingStudent.id, // Ensure original ID is kept
                first_name: studentData.first_name || existingStudent.first_name,
                last_name: studentData.last_name || existingStudent.last_name,
                needs_sync: 1, // Mark for sync
              });
            } else {
              // Add new student
              await db.students_local.add({ ...studentData, needs_sync: 1 });
            }
          }
          break;
        case 'teacher':
        case 'local_teacher_data':
          await db.teachers_local.bulkPut(dataWithIds);
          break;
        case 'class':
        case 'local_class_data':
          await db.classes.bulkPut(dataWithIds);
          break;
        default:
          console.warn(`Unknown data type: ${entry.data_type}`);
      }

      await db.import_staging_local.update(entry.id, { status: 'complete' });
    } catch (error) {
      console.error('Error processing staging entry:', error);
      await db.import_staging_local.update(entry.id, { 
        status: 'error', 
        error_details: error.message 
      });
      setError(error.message);
    }
  }

  setStatus('idle');
};

export const initStagingService = () => {
  liveQuery(() => db.import_staging_local.toArray()).subscribe(() => {
    processStagingData();
  });
};
