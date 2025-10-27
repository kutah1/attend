import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';

export const useStudents = (schoolId) => {
  return useLiveQuery(async () => {
    if (!schoolId) return [];
    const students = await db.students_local.where({ school_id: schoolId }).toArray();
    const classes = await db.classes.where({ school_id: schoolId }).toArray();
    const classMap = new Map(classes.map(cls => [cls.id, cls.name]));

    return students.map(student => ({
      ...student,
      className: student.class_id ? classMap.get(student.class_id) : 'N/A',
    }));
  }, [schoolId]);
};

export const useTeachers = (schoolId) => {
  return useLiveQuery(
    () => schoolId ? db.teachers_local.where({ school_id: schoolId }).toArray() : [],
    [schoolId]
  );
};

export const useClasses = (schoolId) => {
  return useLiveQuery(
    () => schoolId ? db.classes.where({ school_id: schoolId }).toArray() : [],
    [schoolId]
  );
};

export const useAttendance = (schoolId, date) => {
  return useLiveQuery(
    () => db.attendance
      .where({ school_id: schoolId, date: date })
      .toArray(),
    [schoolId, date]
  );
};

export const useStagedImports = (schoolId) => {
  return useLiveQuery(
    () => schoolId ? db.import_staging_local.where({ school_id: schoolId }).toArray() : [],
    [schoolId]
  );
};

export const useDocuments = (schoolId) => {
  return useLiveQuery(
    () => db.documents_local
      .where('school_id')
      .equals(schoolId)
      .and(d => !d.is_deleted)
      .toArray(),
    [schoolId]
  );
};

export const useOfflineChanges = (tableName) => {
  return useLiveQuery(
    () => db.offline_queue
      .where('table_name')
      .equals(tableName)
      .toArray(),
    [tableName]
  );
};

export const useSyncStatus = (tableName) => {
  return useLiveQuery(
    () => db.sync_meta
      .where('table_name')
      .equals(tableName)
      .first(),
    [tableName]
  );
};

export const useOfflineStatus = () => {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOffline;
};