import { db } from '../db';
import { v4 as uuidv4 } from 'uuid';
import { format } from 'date-fns';

export const incrementUsageCounter = async (schoolId, counterType, incrementBy = 1) => {
  if (!schoolId || !counterType) return;

  const monthYear = format(new Date(), 'yyyy-MM');

  try {
    let counterRecord = await db.usage_counters
      .where({ school_id: schoolId, month_year: monthYear })
      .first();

    if (!counterRecord) {
      counterRecord = {
        id: uuidv4(),
        school_id: schoolId,
        month_year: monthYear,
        csv_exports: 0,
        classes_created: 0,
        teachers_created: 0,
        attendance_records_marked: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        needs_sync: 0, // Will be set to 1 on update
      };
    }

    counterRecord[counterType] = (counterRecord[counterType] || 0) + incrementBy;
    counterRecord.needs_sync = 1;
    counterRecord.updated_at = new Date().toISOString();

    await db.usage_counters.put(counterRecord);
    console.log(`Incremented ${counterType} for ${monthYear}. New value: ${counterRecord[counterType]}`);
  } catch (error) {
    console.error(`Error incrementing usage counter ${counterType}:`, error);
  }
};

export const incrementCsvExports = async (schoolId, incrementBy = 1) => {
  await incrementUsageCounter(schoolId, 'csv_exports', incrementBy);
};

export const incrementClassesCreated = async (schoolId, incrementBy = 1) => {
  await incrementUsageCounter(schoolId, 'classes_created', incrementBy);
};

export const incrementTeachersCreated = async (schoolId, incrementBy = 1) => {
  await incrementUsageCounter(schoolId, 'teachers_created', incrementBy);
};

export const incrementAttendanceRecordsMarked = async (schoolId, incrementBy = 1) => {
  await incrementUsageCounter(schoolId, 'attendance_records_marked', incrementBy);
};
