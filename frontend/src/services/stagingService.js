
import { db } from '../db';
import useStagingStore from '../stores/stagingStore';
import { liveQuery } from 'dexie';

import { v4 as uuidv4 } from 'uuid';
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
        case 'local_student_data':
          await db.students_local.bulkPut(dataWithIds);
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
