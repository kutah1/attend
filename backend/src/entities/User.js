const { EntitySchema } = require('typeorm');

/**
 * User Entity for Local Database
 * Supports headteacher and teacher roles, password reset, and account management
 */
const User = new EntitySchema({
  name: 'User',
  tableName: 'users',
  columns: {
    id: {
      type: 'integer',
      primary: true,
      generated: true,
    },
    email: {
      type: 'varchar',
      length: 100,
      unique: true,
    },
    full_name: {
      type: 'varchar',
      length: 100,
    },
    password_hash: {
      type: 'varchar',
      length: 255,
    },
    role: {
      type: 'varchar',
      length: 20,
      default: 'teacher', // 'teacher' or 'headteacher'
    },
    is_active: {
      type: 'boolean',
      default: true,
    },
    reset_token: {
      type: 'varchar',
      length: 100,
      nullable: true,
    },
    reset_token_expiry: {
      type: 'datetime',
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
      name: 'idx_user_email',
      columns: ['email'],
      unique: true,
    },
    {
      name: 'idx_user_role',
      columns: ['role'],
    },
  ],
});

module.exports = User;
