// src/db.js
import Dexie from 'dexie';

export const db = new Dexie('AttendanceAppDB');

db.version(1).stores({
  schools: 'id, &slug, name, plan_code, is_deleted, created_at, updated_at, secret_key',
  classes: 'id, school_id, name, is_deleted, created_at, updated_at, &[school_id+name]',
  teachers_local: 'id, &teacher_code, school_id, first_name, last_name, role, approved, is_deleted, created_at, updated_at',
  students_local: 'id, &student_code, school_id, class_id, first_name, last_name, status, is_deleted, enrolled_at, created_at, updated_at',
  attendance: 'id, school_id, class_id, student_code, teacher_code, date, status, notes, local_updated_at, server_updated_at, approved_by, conflict_version, is_deleted, &[student_code+date+school_id]',
  attendance_queue_local: 'id, school_id, teacher_code, date, payload, is_synced, sync_attempt_count, created_at, updated_at',
  documents_local: 'id, school_id, &file_path, file_name, file_type, is_downloaded, is_deleted, created_at, updated_at',
  document_links_local: 'id, document_id, entity_id, entity_type, created_at, &[document_id+entity_id+entity_type]',
  import_staging_local: 'id, school_id, upload_timestamp, data_type, raw_data_json, status, error_details, created_by'
});
