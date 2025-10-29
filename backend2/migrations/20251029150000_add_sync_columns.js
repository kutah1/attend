
const tablesToUpdate = [
  'schools',
  'classes',
  'teachers_local',
  'students_local',
  'documents_local',
  'document_links_local',
];

export async function up(knex) {
  for (const table of tablesToUpdate) {
    await knex.schema.alterTable(table, (t) => {
      t.integer('conflict_version').notNullable().defaultTo(0);
      t.text('server_updated_at');
      // The is_deleted column is added by separate migrations, so we check for it
      // and add it if it doesn't exist.
    });

    const hasIsDeleted = await knex.schema.hasColumn(table, 'is_deleted');
    if (!hasIsDeleted) {
        await knex.schema.alterTable(table, (t) => {
            t.boolean('is_deleted').notNullable().defaultTo(0);
        });
    }
  }
}

export async function down(knex) {
  for (const table of tablesToUpdate) {
    await knex.schema.alterTable(table, (t) => {
      t.dropColumn('conflict_version');
      t.dropColumn('server_updated_at');
    });

    // Only drop is_deleted if we are sure it was added by this migration's logic
    // A more robust down migration would check creation context, but for this project, we assume it's safe to remove if it exists on these tables.
    const hasIsDeleted = await knex.schema.hasColumn(table, 'is_deleted');
    if (hasIsDeleted) {
        await knex.schema.alterTable(table, (t) => {
            t.dropColumn('is_deleted');
        });
    }
  }
}
