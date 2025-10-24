import request from 'supertest';
import app from '../../app.js';
import { setupTestDatabase, teardownTestDatabase } from '../test-utils.js';

jest.setTimeout(30000);

describe('Health Endpoint', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('should return status 200 and ok message', async () => {
    const response = await request(app).get('/health');
    expect(response.statusCode).toBe(200);
    expect(response.body.status).toEqual('ok');
  });
});