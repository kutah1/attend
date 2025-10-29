
export async function up(knex) {
  await knex.schema.alterTable('attendance', (table) => {
    table.text('created_at').notNullable().defaultTo(knex.fn.now());
    table.text('updated_at').notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex) {
  await knex.schema.alterTable('attendance', (table) => {
    if (knex.schema.hasColumn('created_at')) {
      table.dropColumn('created_at');
    }
    if (knex.schema.hasColumn('updated_at')) {
      table.dropColumn('updated_at');
    }
  });
}
