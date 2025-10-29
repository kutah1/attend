// Add an is_deleted column to attendance_queue_local (if missing)
export async function up(knex) {
  const hasColumn = await knex.schema.hasColumn('attendance_queue_local', 'is_deleted');
  if (!hasColumn) {
    await knex.schema.alterTable('attendance_queue_local', (table) => {
      table.boolean('is_deleted').notNullable().defaultTo(0);
    });
    console.log("✅ Added 'is_deleted' column to attendance_queue_local");
  } else {
    console.log("ℹ️ 'is_deleted' column already exists in attendance_queue_local, skipping");
  }
}

export async function down(knex) {
  const hasColumn = await knex.schema.hasColumn('attendance_queue_local', 'is_deleted');
  if (hasColumn) {
    await knex.schema.alterTable('attendance_queue_local', (table) => {
      table.dropColumn('is_deleted');
    });
    console.log("🗑️ Removed 'is_deleted' column from attendance_queue_local");
  }
}
