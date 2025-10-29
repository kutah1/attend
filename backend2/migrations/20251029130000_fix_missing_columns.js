
export async function up(knex) {
  // Add missing columns to schools table
  await knex.schema.alterTable('schools', (table) => {
    if (!knex.schema.hasColumn('conflict_version')) {
      table.integer('conflict_version').defaultTo(0);
    }
    if (!knex.schema.hasColumn('server_updated_at')) {
      table.datetime('server_updated_at');
    }
    if (!knex.schema.hasColumn('local_updated_at')) {
      table.text('local_updated_at');
    }
    if (!knex.schema.hasColumn('needs_sync')) {
      table.boolean('needs_sync').defaultTo(true);
    }
  });

  // Add missing columns to teachers_local table
  await knex.schema.alterTable('teachers_local', (table) => {
    if (!knex.schema.hasColumn('conflict_version')) {
      table.integer('conflict_version').defaultTo(0);
    }
    if (!knex.schema.hasColumn('local_updated_at')) {
      table.text('local_updated_at');
    }
    if (!knex.schema.hasColumn('needs_sync')) {
      table.boolean('needs_sync').defaultTo(true);
    }
    if (!knex.schema.hasColumn('server_updated_at')) {
      table.datetime('server_updated_at');
    }
  });
}

export async function down(knex) {
  await knex.schema.alterTable('schools', (table) => {
    table.dropColumn('conflict_version');
    table.dropColumn('server_updated_at');
    table.dropColumn('local_updated_at');
    table.dropColumn('needs_sync');
  });

  await knex.schema.alterTable('teachers_local', (table) => {
    table.dropColumn('conflict_version');
    table.dropColumn('local_updated_at');
    table.dropColumn('needs_sync');
    table.dropColumn('server_updated_at');
  });
}
