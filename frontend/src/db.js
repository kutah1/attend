// src/db.js
import Dexie from 'dexie';

// Create database instance
export const db = new Dexie('AttendanceAppDB');

import useStagingStore from './stores/stagingStore';

// Define sync tracking hooks
function addSyncHooks(table) {
  if (!table) return;

  const tableName = table.name;

  table.hook('creating', (primKey, obj) => {
    obj.needs_sync = 1;
    obj.local_updated_at = new Date().toISOString();
    obj.server_updated_at = null;
    useStagingStore.getState().addRecordToSync(obj, tableName);
    return obj;
  });

  table.hook('updating', (mods, primKey, obj) => {
    if (!Object.prototype.hasOwnProperty.call(mods, 'needs_sync')) {
      mods.needs_sync = 1;
    }
    mods.local_updated_at = new Date().toISOString();
    const updatedRecord = { ...obj, ...mods };
    useStagingStore.getState().addRecordToSync(updatedRecord, tableName);
    return mods;
  });
}

// ---------------------------
// Version 2 schema
// ---------------------------
db.version(3).stores({
  // Core tables with optimistic locking
  schools: [
    'id, &slug, name, plan_code, is_deleted',
    'created_at, updated_at, needs_sync'
  ].join(','),

  classes: [
    'id, school_id, name, grade, section, room, schedule, is_deleted',
    'created_at, updated_at, &[school_id+name], needs_sync'
  ].join(','),

  // PII tables with local data
  teachers_local: [
    'id, &teacher_code, *school_id, user_id, first_name, last_name',
    'email, role, approved, department, is_deleted',
    'created_at, updated_at, needs_sync'
  ].join(','),

  students_local: [
    'id, &student_code, *school_id, *class_id',
    'first_name, last_name, status, is_deleted',
    'enrolled_at, created_at, updated_at, needs_sync'
  ].join(','),

  // Attendance tracking
  attendance: [
    'id, *school_id, *class_id, *student_id, *teacher_id',
    'class_name, student_fname, student_lname, student_code, teacher_code',
    'date, status, notes, local_updated_at, server_updated_at',
    'approved_by, is_deleted',
    '&[student_code+date], needs_sync'
  ].join(','),
    attendance_queue_local: [
    'id, *school_id, *teacher_code, date, payload',
    'status, server_processed_at, error_details, is_synced, sync_attempt_count, needs_sync',
    'created_at, updated_at'
  ].join(','),

  // Document management
  documents_local: [
    'id, *school_id, &file_path, file_name, file_type',
    'mime_type, size, hash, is_deleted',
    'created_at, updated_at, needs_sync'
  ].join(','),

  document_links_local: [
    'id, *document_id, entity_id, entity_type',
    'created_at, &[document_id+entity_id+entity_type]',
    'needs_sync, is_deleted' // ✅ added is_deleted
  ].join(','),

  // Sync and audit
  audit_logs_local: [
    'id, *school_id, entity_type, entity_id',
    'action, actor, details, created_at, needs_sync' // ✅ added needs_sync
  ].join(','),

  sync_queue: [
    'id, table_name, record_id, action',
    'retry_count, last_attempt, error, payload',
    'created_at, updated_at, needs_sync' // ✅ added needs_sync
  ].join(','),

  sync_meta: [
    'id, table_name, last_sync_at',
    'status, error'
  ].join(','),

  // CSV/Data Import
  import_staging_local: [
    'id, school_id, upload_timestamp, data_type',
    'raw_data_json, status, error_details, created_by',
    'needs_sync, is_deleted' // ✅ added both fields
  ].join(','),

  usage_counters: [
    'id, *school_id, &month_year',
    'csv_exports, classes_created, teachers_created, attendance_records_marked',
    'created_at, updated_at, needs_sync'
  ].join(','),
});

// ---------------------------
// Tables that need sync tracking
// ---------------------------
const SYNCED_TABLES = [
  'schools',
  'classes',
  'teachers_local',
  'students_local',
  'attendance',
  'documents_local',
  'document_links_local',
  'import_staging_local',
    'attendance_queue_local',

  'usage_counters',
];

// ---------------------------
// Initialize sync hooks after database opens
// ---------------------------
import { initStagingService } from './services/stagingService';
db.on('ready', () => {
  initStagingService();
  SYNCED_TABLES.forEach(tableName => {
    addSyncHooks(db[tableName]);
  });

  // Initialize sync metadata
  db.sync_meta.bulkPut([
    { id: 1, table_name: 'schools', last_sync_at: null, error: null },
    { id: 2, table_name: 'classes', last_sync_at: null, error: null },
    { id: 3, table_name: 'teachers_local', last_sync_at: null, error: null },
    { id: 4, table_name: 'students_local', last_sync_at: null, error: null },
    { id: 5, table_name: 'attendance', last_sync_at: null, error: null },
    { id: 6, table_name: 'documents_local', last_sync_at: null, error: null },
    { id: 7, table_name: 'document_links_local', last_sync_at: null, error: null },
    { id: 8, table_name: 'import_staging_local', last_sync_at: null, error: null },
    { id: 9, table_name: 'attendance_queue_local', last_sync_at: null, error: null },
    { id: 10, table_name: 'audit_logs_local', last_sync_at: null, error: null },
    { id: 11, table_name: 'sync_queue', last_sync_at: null, error: null },
    { id: 12, table_name: 'usage_counters', last_sync_at: null, error: null },
  ]).catch(() => { /* Ignore if already exists */ });
});

export default db;
