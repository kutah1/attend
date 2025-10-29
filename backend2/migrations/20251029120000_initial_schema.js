export async function up(knex) {
  await knex.schema.createTable('schools', (table) => {
    table.text('id').primary().notNullable();
    table.text('slug').unique().notNullable();
    table.text('name').notNullable();
    table.text('plan_code').notNullable().defaultTo('FREE');
    table.boolean('is_deleted').notNullable().defaultTo(0);
    table.text('created_at').notNullable();
    table.text('updated_at').notNullable();
    table.text('secret_key').notNullable(); // NEW: Stores the plain-text, decoded key
  });

  await knex.schema.createTable('classes', (table) => {
    table.text('id').primary().notNullable();
    table.text('school_id').notNullable().references('schools.id').onDelete('CASCADE');
    table.text('name').notNullable();
    table.boolean('is_deleted').notNullable().defaultTo(0);
    table.text('created_at').notNullable();
    table.text('updated_at').notNullable();
    table.unique(['school_id', 'name']);
  });

  await knex.schema.createTable('teachers_local', (table) => {
    table.text('id').primary().notNullable();
    table.text('teacher_code').unique().notNullable();
    table.text('school_id').notNullable().references('schools.id').onDelete('CASCADE');
    table.text('first_name').notNullable();
    table.text('last_name').notNullable();
    table.text('email').notNullable(); // Added email column
    table.text('role').notNullable().defaultTo('teacher');
    table.text('approved').notNullable().defaultTo(0);
    table.boolean('is_deleted').notNullable().defaultTo(0);
    table.text('reset_token');
    table.text('reset_token_expires');
    table.text('created_at').notNullable();
    table.text('updated_at').notNullable();
  });

  await knex.schema.createTable('students_local', (table) => {
    table.text('id').primary().notNullable();
    table.text('student_code').unique().notNullable();
    table.text('school_id').notNullable().references('schools.id').onDelete('CASCADE');
    table.text('class_id').references('classes.id').onDelete('SET NULL');
    table.text('first_name').notNullable();
    table.text('last_name').notNullable();
    table.text('status').notNullable().defaultTo('enrolled');
    table.boolean('is_deleted').notNullable().defaultTo(0);
    table.text('enrolled_at');
    table.text('created_at').notNullable();
    table.text('updated_at').notNullable();
  });

  await knex.schema.createTable('attendance', (table) => {
    table.text('id').primary().notNullable();
    table.text('school_id').notNullable().references('schools.id').onDelete('CASCADE');
    table.text('class_id').references('classes.id').onDelete('SET NULL');
    table.text('student_code').notNullable();
    table.text('teacher_code').notNullable();
    table.text('date').notNullable();
    table.text('status').notNullable();
    table.text('notes');
    table.text('local_updated_at').notNullable();
    table.text('server_updated_at');
    table.text('approved_by');
    table.integer('conflict_version').notNullable().defaultTo(0);
    table.boolean('is_deleted').notNullable().defaultTo(0);
    table.unique(['student_code', 'date', 'school_id']);
  });

  await knex.schema.createTable('attendance_queue_local', (table) => {
    table.text('id').primary().notNullable();
    table.text('school_id').notNullable().references('schools.id').onDelete('CASCADE');
    table.text('teacher_code').notNullable();
    table.text('date').notNullable();
    table.text('payload').notNullable(); // JSON string of bulk marks
    table.boolean('is_synced').notNullable().defaultTo(0);
    table.integer('sync_attempt_count').notNullable().defaultTo(0);
    table.text('created_at').notNullable();
    table.text('updated_at').notNullable();
  });

  await knex.schema.createTable('documents_local', (table) => {
    table.text('id').primary().notNullable();
    table.text('school_id').notNullable().references('schools.id').onDelete('CASCADE');
    table.text('file_path').unique().notNullable();
    table.text('file_name').notNullable();
    table.text('file_type').notNullable();
    table.text('mime_type');
    table.integer('size');
    table.text('hash');
    table.boolean('is_downloaded').notNullable().defaultTo(0);
    table.boolean('is_deleted').notNullable().defaultTo(0);
    table.text('created_at').notNullable();
    table.text('updated_at').notNullable();
  });

  await knex.schema.createTable('document_links_local', (table) => {
    table.text('id').primary().notNullable();
    table.text('document_id').notNullable().references('documents_local.id').onDelete('CASCADE');
    table.text('entity_id').notNullable();
    table.text('entity_type').notNullable();
    table.text('created_at').notNullable();
    table.unique(['document_id', 'entity_id', 'entity_type']);
  });

  await knex.schema.createTable('import_staging_local', (table) => {
    table.text('id').primary().notNullable();
    table.text('school_id').notNullable();
    table.text('upload_timestamp').notNullable();
    table.text('data_type').notNullable();
    table.text('raw_data_json').notNullable();
    table.text('status').notNullable().defaultTo('draft');
    table.text('error_details');
    table.text('created_by').notNullable();
  });

  await knex.schema.createTable('audit_logs_local', (table) => {
    table.text('id').primary().notNullable();
    table.text('school_id').notNullable();
    table.text('entity_type').notNullable();
    table.text('entity_id').notNullable();
    table.text('action').notNullable();
    table.text('actor').notNullable();
    table.text('details');
    table.text('created_at').notNullable();
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('audit_logs_local');
  await knex.schema.dropTableIfExists('import_staging_local');
  await knex.schema.dropTableIfExists('document_links_local');
  await knex.schema.dropTableIfExists('documents_local');
  await knex.schema.dropTableIfExists('attendance_queue_local');
  await knex.schema.dropTableIfExists('attendance');
  await knex.schema.dropTableIfExists('students_local');
  await knex.schema.dropTableIfExists('teachers_local');
  await knex.schema.dropTableIfExists('classes');
  await knex.schema.dropTableIfExists('schools');
}