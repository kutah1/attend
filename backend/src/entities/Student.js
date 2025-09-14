const { EntitySchema } = require('typeorm');

/**
 * Student Entity for Local Database
 * Stores encrypted student information locally
 */
const Student = new EntitySchema({
  name: 'Student',
  tableName: 'students',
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
    local_id: {
      type: 'varchar',
      length: 50,
    },
    full_name: {
      type: 'varchar',
      length: 200,
    },
    class_token: {
      type: 'varchar',
      length: 100,
    },
    class_name: {
      type: 'varchar',
      length: 100,
    },
    school_id: {
      type: 'varchar',
      length: 50,
      default: 'school_001',
    },
    status: {
      type: 'varchar',
      length: 20,
      default: 'active',
    },
    effective_from: {
      type: 'date',
      nullable: true,
    },
    effective_to: {
      type: 'date',
      nullable: true,
    },
    attributes_hash: {
      type: 'varchar',
      length: 100,
      nullable: true,
    },
    notes: {
      type: 'text',
      nullable: true,
    },
    created_at: {
      type: 'datetime',
      createDate: true,
    },
    updated_at: {
      type: 'datetime',
      updateDate: true,
    },
  },
  indices: [
    {
      name: 'idx_student_school_local',
      columns: ['school_id', 'local_id'],
      unique: true,
    },
    {
      name: 'idx_student_school_class',
      columns: ['school_id', 'class_token'],
    },
    {
      name: 'idx_student_token',
      columns: ['student_token'],
    },
    {
      name: 'idx_student_status',
      columns: ['status'],
    },
  ],
});

module.exports = Student;