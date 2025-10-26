import { db } from '../db';

export const addToQueue = async (payload) => {
  return db.attendance_queue_local.add(payload);
};

export const getPendingQueue = async () => {
  return db.attendance_queue_local.where('is_synced').equals(0).toArray();
};

export const markSynced = async (id) => {
  const record = await db.attendance_queue_local.get(id);
  if (record) {
    record.is_synced = 1;
    record.sync_attempt_count = (record.sync_attempt_count || 0) + 1;
    return db.attendance_queue_local.put(record);
  }
};
