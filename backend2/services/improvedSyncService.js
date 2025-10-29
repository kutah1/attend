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

export async function processPushChanges(changes, user) {
  const results = [];
  await knex.transaction(async trx => {
    for (const change of changes) {
      const { type, table, record } = change;
      try {
        // Authorization check: Ensure the school_id in the record matches the authenticated user's school_id
        if (user && record.school_id && record.school_id !== user.school_id) {
          logger.warn(`Unauthorized attempt to modify record in table ${table} for school_id ${record.school_id} by user from school_id ${user.school_id}`);
          results.push({ status: 'error', id: record.id, message: 'Unauthorized: School ID mismatch' });
          continue; // Skip this change and proceed to the next
        }

        // Additional authorization check for teacher_code if applicable
        if (user && table === 'attendance' && record.teacher_code && record.teacher_code !== user.teacher_code) {
          logger.warn(`Unauthorized attempt to modify attendance record for teacher_code ${record.teacher_code} by user ${user.teacher_code}`);
          results.push({ status: 'error', id: record.id, message: 'Unauthorized: Teacher Code mismatch' });
          continue; // Skip this change and proceed to the next
        }

        let result;
        switch (type) {
        case 'create':
          if (!record.id) record.id = uuidv4();
          record.created_at = new Date().toISOString();
          record.updated_at = new Date().toISOString();
          record.server_updated_at = new Date().toISOString(); // Set server_updated_at on creation
          record.conflict_version = 0; // Initialize conflict_version for new records

          if (table === 'attendance') {
            record.local_updated_at = new Date().toISOString();
          } else if (table === 'attendance_queue_local') {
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
          } else if (table === 'import_staging_local') {
            // For import_staging_local, the raw data is stored, and its status is updated.
            // The actual student creation in students_local (and cloud) happens after approval.
            record.status = 'pending_sync'; // Indicate it's ready for cloud sync/approval
          }

          await trx(table).insert(record);
          result = { status: 'success', id: record.id };
          break;
        case 'update':
          const existingRecord = await trx(table).where({ id: record.id }).first();
          if (existingRecord) {
            if (record.conflict_version && existingRecord.conflict_version > record.conflict_version) {
              // Conflict detected: frontend's version is older than server's
              const resolved = resolveConflict(record, existingRecord);
              await trx(table).where({ id: record.id }).update({
                ...resolved,
                server_updated_at: new Date().toISOString(),
                conflict_version: (existingRecord.conflict_version || 0) + 1,
              });
              result = { status: 'conflict_resolved', id: record.id, resolvedRecord: resolved };
            } else {
              // No conflict or frontend's version is newer/same
              record.updated_at = new Date().toISOString();
              record.server_updated_at = new Date().toISOString(); // Update server_updated_at
              record.conflict_version = (existingRecord.conflict_version || 0) + 1; // Increment conflict_version

              if (table === 'attendance') {
                record.local_updated_at = new Date().toISOString();
              } else if (table === 'attendance_queue_local') {
                // Handle updates to attendance queue, e.g., status changes
              } else if (table === 'import_staging_local') {
                // Handle updates to import staging, e.g., status changes
              }
              await trx(table).where({ id: record.id }).update(record);
              result = { status: 'success', id: record.id };
            }
          } else {
            // If record doesn't exist on server, treat as create
            if (!record.id) record.id = uuidv4();
            record.created_at = new Date().toISOString();
            record.updated_at = new Date().toISOString();
            record.server_updated_at = new Date().toISOString(); // Set server_updated_at on creation
            record.conflict_version = 0; // Initialize conflict_version for new records

            if (table === 'attendance') {
              record.local_updated_at = new Date().toISOString();
            } else if (table === 'attendance_queue_local') {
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
                  server_updated_at: new Date().toISOString(), // Set server_updated_at for attendance records
                  approved_by: null,
                  conflict_version: 0,
                  is_deleted: 0,
                };
                await trx('attendance').insert(attendanceRecord);
              }
              record.is_synced = 1;
            } else if (table === 'import_staging_local') {
              // For import_staging_local, the raw data is stored, and its status is updated.
              // The actual student creation in students_local (and cloud) happens after approval.
              record.status = 'pending_sync'; // Indicate it's ready for cloud sync/approval
            }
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
      results.push(result);
    } catch (error) {
      logger.error(`Error processing change for table ${table}, type ${type}:`, error);
      results.push({ status: 'error', id: record.id, message: error.message });
    }
  }
  }); // End of transaction
  return results;
}

export async function processPullChanges(lastSyncAt, limit, offset) {
  const tables = [
    'schools', 'classes', 'teachers_local', 'students_local', 
    'attendance', 'attendance_queue_local', 'documents_local', 
    'document_links_local', 'import_staging_local'
  ];
  const data = {};

  for (const table of tables) {
    let query = knex(table).select('*');
    // Only pull records that are not marked as deleted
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
  }
  return { data, newSyncAt: new Date().toISOString() };
}
