
import { jest, describe, beforeEach, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../../app.js';
import { setupTestDatabase, teardownTestDatabase } from '../test-utils.js';
import { getDbConnection } from '../../config/db.js';

jest.setTimeout(30000);

describe('POST /sync/pull', () => {
  let db;

  beforeAll(async () => {
    await setupTestDatabase();
    db = await getDbConnection();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    // Clear all tables before each test
    const tables = ['schools', 'classes', 'teachers_local', 'students_local', 'attendance', 'attendance_queue_local', 'documents_local', 'document_links_local', 'import_staging_local'];
    for (const table of tables) {
      await db.run(`DELETE FROM ${table}`);
    }
  });

  it('should pull all local changes and sync to the cloud', async () => {
    // Insert some data into the local database
    await db.run("INSERT INTO schools (id, name, slug) VALUES ('school-1', 'Test School', 'test-school')");
    await db.run("INSERT INTO classes (id, name, school_id) VALUES ('class-1', 'Test Class', 'school-1')");

    const response = await request(app)
      .post('/sync/pull')
      .expect(200);

    expect(response.body).toHaveProperty('success', true);
    expect(response.body).toHaveProperty('message', 'Pull sync to cloud completed');
    expect(response.body.processed).toBe(2);
    expect(response.body.success).toBe(2);
    expect(response.body.failed).toBe(0);
  });
});
