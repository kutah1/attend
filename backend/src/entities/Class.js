const { EntitySchema } = require('typeorm');

/**
 * Class Entity for Local Database
 * Stores class information and metadata
 */
const Class = new EntitySchema({
  name: 'Class',
  tableName: 'classes',
  columns: {
    id: {
      type: 'integer',
      primary: true,
      generated: true,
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
    year_group: {
      type: 'varchar',
      length: 50,
      nullable: true,
    },
    teacher_in_charge: {
      type: 'varchar',
      length: 200,
      nullable: true,
    },
    classroom: {
      type: 'varchar',
      length: 100,
      nullable: true,
    },
    capacity: {
      type: 'integer',
      default: 0,
    },
    status: {
      type: 'varchar',
      length: 20,
      default: 'active',
    },
    description: {
      type: 'text',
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
    updated_at: {
      type: 'datetime',
      updateDate: true,
    },
  },
  indices: [
    {
      name: 'idx_class_school_token',
      columns: ['school_id', 'class_token'],
      unique: true,
    },
    {
      name: 'idx_class_school_name',
      columns: ['school_id', 'class_name'],
      unique: true,
    },
    {
      name: 'idx_class_token',
      columns: ['class_token'],
    },
  ],
});

module.exports = Class;