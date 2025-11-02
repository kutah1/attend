import { db } from '../../db';
import { supabase } from '../../utils/supabaseClient';
import useStudentStore from '../../stores/studentStore';

// Placeholder cloud API calls
export const syncStagedImportsToCloud = async () => {
  const stagedImports = await db.import_staging_local.where('status').equals('pending_sync').toArray();
  for (const imp of stagedImports) {
    try {
      console.log(`Syncing import ${imp.id} to cloud...`);
      const { data, error } = await supabase.functions.invoke('stage-student-import', {
        body: {
          importId: imp.id,
          schoolId: imp.school_id,
          createdByTeacherCode: imp.created_by,
          rawDataJson: imp.raw_data_json,
        },
      });

      if (error) {
        throw error;
      }

      // Assuming the Edge Function returns a success status
      if (data && data.success) {
        await db.import_staging_local.update(imp.id, { status: 'synced' });
        console.log(`Successfully synced import ${imp.id} to cloud.`);
      } else {
        throw new Error(data?.message || 'Unknown error from Edge Function');
      }
    } catch (error) {
      console.error(`Failed to sync import ${imp.id}:`, error);
      await db.import_staging_local.update(imp.id, { status: 'error', error_details: error.message });
    }
  }
};

export const syncApprovedStudentsFromCloud = async (schoolId) => {
  try {
    console.log(`Fetching approved students for school ${schoolId} from cloud...`);
    const { data: cloudStudents, error } = await supabase
      .from('students_cloud')
      .select('*')
      .eq('school_id', schoolId)
      .eq('status', 'enrolled');

    if (error) {
      throw error;
    }

    if (cloudStudents) {
      for (const cloudStudent of cloudStudents) {
        // Retrieve PII from local import_staging_local
        const importRecord = await db.import_staging_local
          .where('school_id').equals(schoolId)
          .and(imp => {
            const parsedRawData = JSON.parse(imp.raw_data_json);
            return parsedRawData.some(s => s.student_code === cloudStudent.student_code);
          })
          .first();

        let firstName = '';
        let lastName = '';

        if (importRecord) {
          const parsedRawData = JSON.parse(importRecord.raw_data_json);
          const matchingStudent = parsedRawData.find(s => s.student_code === cloudStudent.student_code);
          if (matchingStudent) {
            firstName = matchingStudent.first_name || '';
            lastName = matchingStudent.last_name || '';
          }
        }

        const localStudent = {
          ...cloudStudent,
          first_name: firstName,
          last_name: lastName,
          // Ensure other PII fields are handled if they exist in students_local but not students_cloud
        };

        const exists = await db.students_local.get(localStudent.id);
        if (exists) {
          await db.students_local.update(localStudent.id, localStudent);
        } else {
          await db.students_local.add(localStudent);
        }
      }
      console.log(`Successfully synced ${cloudStudents.length} approved students from cloud.`);
    }
  } catch (error) {
    console.error('Failed to sync approved students:', error);
  }
};

export const syncStudents = (schoolId) => {
  const { setStudents, setLastSync } = useStudentStore.getState();

  const fetchAndSetStudents = async () => {
    if (!schoolId) return;

    try {
      const { data, error } = await supabase
        .from('students_cloud')
        .select('id, student_code, class_id, status, enrolled_at, created_at, updated_at')
        .eq('school_id', schoolId);

      if (error) throw error;

      setStudents(data);
      setLastSync(new Date());
    } catch (err) {
      console.error('Error fetching cloud students:', err);
    }
  };

  // Initial fetch
  fetchAndSetStudents();

  // Poll for updates every 5 seconds
  const intervalId = setInterval(fetchAndSetStudents, 5000);

  // Return a function to clear the interval
  return () => clearInterval(intervalId);
};
