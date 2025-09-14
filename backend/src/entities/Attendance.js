const { EntitySchema } = require('typeorm');

/**
 * Attendance Entity for Local Database
 * Stores attendance records with tokenized student references
 */
const Attendance = new EntitySchema({
  name: 'Attendance',
  tableName: 'attendance',
  columns: {
    id: {
      type: 'integer',
      primary: true,
      generated: true,
    },
    student_token: {
      type: 'varchar',
      length: 100,
    },
    school_id: {
      type: 'varchar',
      length: 50,
      default: 'school_001',
    },
    att_date: {
      type: 'date',
    },
    period: {
      type: 'varchar',
      length: 20,
      nullable: true,
    },
    status: {
      type: 'varchar',
      length: 20,
    },
    reason_code: {
      type: 'varchar',
      length: 50,
      nullable: true,
    },
    notes: {
      type: 'text',
      nullable: true,
    },
    marked_by: {
      type: 'varchar',
      length: 100,
      nullable: true,
    },
    marked_at: {
      type: 'datetime',
      nullable: true,
    },
    synced_at: {
      type: 'datetime',
      nullable: true,
    },
    sync_attempts: {
      type: 'integer',
      default: 0,
    },
    sync_error: {
      type: 'varchar',
      length: 100,
      nullable: true,
    },
    metadata: {
      type: 'simple-json',
      nullable: true,
    },
    created_at: {
      type: 'datetime',
      createDate: true,
    },
  },
  indices: [
    {
      name: 'idx_attendance_school_date',
      columns: ['school_id', 'att_date'],
    },
    {
      name: 'idx_attendance_student_date',
      columns: ['student_token', 'att_date'],
    },
    {
      name: 'idx_attendance_unique',
      columns: ['school_id', 'student_token', 'att_date'],
      unique: true,
    },
    {
      name: 'idx_attendance_sync',
      columns: ['synced_at'],
    },
  ],
});

module.exports = Attendance;