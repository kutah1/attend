export async function up(knex) {
  // --- TEACHERS_LOCAL ---
  const hasConflictVersionTeachers = await knex.schema.hasColumn('teachers_local', 'conflict_version');
  if (!hasConflictVersionTeachers) {
    await knex.schema.alterTable('teachers_local', (table) => {
      table.integer('conflict_version').defaultTo(0);
    });
  }

  // --- ATTENDANCE ---
  const hasServerUpdatedAtAttendance = await knex.schema.hasColumn('attendance', 'server_updated_at');
  if (!hasServerUpdatedAtAttendance) {
    await knex.schema.alterTable('attendance', (table) => {
      table.datetime('server_updated_at').nullable();
    });
  }

  // --- SCHOOLS ---
  const hasConflictVersionSchools = await knex.schema.hasColumn('schools', 'conflict_version');
  if (!hasConflictVersionSchools) {
    await knex.schema.alterTable('schools', (table) => {
      table.integer('conflict_version').defaultTo(0);
    });
  }

  const hasServerUpdatedAtSchools = await knex.schema.hasColumn('schools', 'server_updated_at');
  if (!hasServerUpdatedAtSchools) {
    await knex.schema.alterTable('schools', (table) => {
      table.datetime('server_updated_at').nullable();
    });
  }
}

export async function down(knex) {
  const hasConflictVersionTeachers = await knex.schema.hasColumn('teachers_local', 'conflict_version');
  if (hasConflictVersionTeachers) {
    await knex.schema.alterTable('teachers_local', (table) => {
      table.dropColumn('conflict_version');
    });
  }

  const hasServerUpdatedAtAttendance = await knex.schema.hasColumn('attendance', 'server_updated_at');
  if (hasServerUpdatedAtAttendance) {
    await knex.schema.alterTable('attendance', (table) => {
      table.dropColumn('server_updated_at');
    });
  }

  const hasConflictVersionSchools = await knex.schema.hasColumn('schools', 'conflict_version');
  if (hasConflictVersionSchools) {
    await knex.schema.alterTable('schools', (table) => {
      table.dropColumn('conflict_version');
    });
  }

  const hasServerUpdatedAtSchools = await knex.schema.hasColumn('schools', 'server_updated_at');
  if (hasServerUpdatedAtSchools) {
    await knex.schema.alterTable('schools', (table) => {
      table.dropColumn('server_updated_at');
    });
  }
}
