// Add an is_deleted column to import_staging_local (if missing)
export async function up(knex) {
  const hasColumn = await knex.schema.hasColumn('import_staging_local', 'is_deleted');
  if (!hasColumn) {
    await knex.schema.alterTable('import_staging_local', (table) => {
      table.boolean('is_deleted').notNullable().defaultTo(0);
    });
    console.log("✅ Added 'is_deleted' column to import_staging_local");
  } else {
    console.log("ℹ️ 'is_deleted' column already exists in import_staging_local, skipping");
  }
}

export async function down(knex) {
  const hasColumn = await knex.schema.hasColumn('import_staging_local', 'is_deleted');
  if (hasColumn) {
    await knex.schema.alterTable('import_staging_local', (table) => {
      table.dropColumn('is_deleted');
    });
    console.log("🗑️ Removed 'is_deleted' column from import_staging_local");
  }
}
