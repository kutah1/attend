import { getDbConnection } from '../config/database.js';
import { resolveConflict } from './conflictResolver.js';
import { v4 as uuidv4 } from 'uuid';
import winston from 'winston';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
});

const knex = getDbConnection();

async function _processGenericChange(change, trx) {
  const { type, table, record } = change;
  let result;

  switch (type) {
    case 'create':
      if (!record.id) record.id = uuidv4();
      record.created_at = new Date().toISOString();
      record.updated_at = new Date().toISOString();
      record.server_updated_at = new Date().toISOString();
      record.conflict_version = 0;
      await trx(table).insert(record);
      result = { status: 'success', id: record.id };
      break;
    case 'update':
      const existingRecord = await trx(table).where({ id: record.id }).first();
      if (existingRecord) {
        if (record.conflict_version && existingRecord.conflict_version > record.conflict_version) {
          const resolved = resolveConflict(record, existingRecord);
          await trx(table).where({ id: record.id }).update({
            ...resolved,
            server_updated_at: new Date().toISOString(),
            conflict_version: (existingRecord.conflict_version || 0) + 1,
          });
          result = { status: 'conflict_resolved', id: record.id, resolvedRecord: resolved };
        } else {
          record.updated_at = new Date().toISOString();
          record.server_updated_at = new Date().toISOString();
          record.conflict_version = (existingRecord.conflict_version || 0) + 1;
          await trx(table).where({ id: record.id }).update(record);
          result = { status: 'success', id: record.id };
        }
      } else {
        if (!record.id) record.id = uuidv4();
        record.created_at = new Date().toISOString();
        record.updated_at = new Date().toISOString();
        record.server_updated_at = new Date().toISOString();
        record.conflict_version = 0;
        await trx(table).insert(record);
        result = { status: 'success', id: record.id };
      }
      break;
    case 'delete':
      await trx(table).where({ id: record.id }).update({ is_deleted: 1, updated_at: new Date().toISOString() });
      result = { status: 'success', id: record.id };
      break;
    default:
      result = { status: 'error', message: 'Unknown change type' };
  }
  return result;
}

async function _processAttendanceChange(change, trx) {
  const { record } = change;
  record.local_updated_at = new Date().toISOString();
  return _processGenericChange(change, trx);
}

async function _processAttendanceQueueChange(change, trx) {
    const { type, table, record } = change;

    if (type === 'create' || (type === 'update' && !await trx(table).where({ id: record.id }).first())) {
        const bulkMarks = JSON.parse(record.payload);
        for (const mark of bulkMarks) {
            const attendanceRecord = {
                id: uuidv4(),
                school_id: record.school_id,
                class_id: mark.class_id,
                student_code: mark.student_code,
                teacher_code: record.teacher_code,
                date: mark.date,
                status: mark.status,
                notes: mark.notes,
                local_updated_at: new Date().toISOString(),
                server_updated_at: new Date().toISOString(),
                approved_by: null,
                conflict_version: 0,
                is_deleted: 0,
            };
            await trx('attendance').insert(attendanceRecord);
        }
        record.is_synced = 1;
    }
    
    return _processGenericChange(change, trx);
}


async function _processImportStagingChange(change, trx) {
    const { type, record } = change;
    if (type === 'create') {
        record.status = 'pending_sync';
    }
    return _processGenericChange(change, trx);
}

async function _processSingleChange(change, trx, user) {
  const { table, record } = change;

  if (user && record.school_id && record.school_id !== user.school_id) {
    logger.warn(`Unauthorized attempt to modify record in table ${table} for school_id ${record.school_id} by user from school_id ${user.school_id}`);
    return { status: 'error', id: record.id, message: 'Unauthorized: School ID mismatch' };
  }

  if (user && table === 'attendance' && record.teacher_code && record.teacher_code !== user.teacher_code) {
    logger.warn(`Unauthorized attempt to modify attendance record for teacher_code ${record.teacher_code} by user ${user.teacher_code}`);
    return { status: 'error', id: record.id, message: 'Unauthorized: Teacher Code mismatch' };
  }

  switch (table) {
    case 'attendance':
      return _processAttendanceChange(change, trx);
    case 'attendance_queue_local':
      return _processAttendanceQueueChange(change, trx);
    case 'import_staging_local':
      return _processImportStagingChange(change, trx);
    default:
      return _processGenericChange(change, trx);
  }
}

export async function processPushChanges(changes, user) {
  const results = [];
  await knex.transaction(async trx => {
    for (const change of changes) {
      try {
        const result = await _processSingleChange(change, trx, user);
        results.push(result);
      } catch (error) {
        logger.error(`Error processing change for table ${change.table}, type ${change.type}:`, error);
        results.push({ status: 'error', id: change.record.id, message: error.message });
      }
    }
  });
  return results;
}

export async function processPullChanges(lastSyncAt, limit, offset) {
  const tables = [
    'schools', 'classes', 'teachers_local', 'students_local', 
    'attendance', 'attendance_queue_local', 'documents_local', 
    'document_links_local', 'import_staging_local'
  ];
  const data = {};

  const promises = tables.map(async (table) => {
    let query = knex(table).select('*');
    query = query.where('is_deleted', '!=', 1);

    if (lastSyncAt) {
      query = query.where('updated_at', '>', lastSyncAt);
    }
    if (limit) {
      query = query.limit(limit);
    }
    if (offset) {
      query = query.offset(offset);
    }
    data[table] = await query;
  });

  await Promise.all(promises);

  return { data, newSyncAt: new Date().toISOString() };
}
