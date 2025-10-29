// Add an is_deleted column to document_links_local (if missing)
export async function up(knex) {
  const hasColumn = await knex.schema.hasColumn('document_links_local', 'is_deleted');
  if (!hasColumn) {
    await knex.schema.alterTable('document_links_local', (table) => {
      table.boolean('is_deleted').notNullable().defaultTo(0);
    });
    console.log("✅ Added 'is_deleted' column to document_links_local");
  } else {
    console.log("ℹ️ 'is_deleted' column already exists in document_links_local, skipping");
  }
}

export async function down(knex) {
  const hasColumn = await knex.schema.hasColumn('document_links_local', 'is_deleted');
  if (hasColumn) {
    await knex.schema.alterTable('document_links_local', (table) => {
      table.dropColumn('is_deleted');
    });
    console.log("🗑️ Removed 'is_deleted' column from document_links_local");
  }
}
