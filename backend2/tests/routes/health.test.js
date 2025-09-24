import request from 'supertest';
import app from '../../app.js';

describe('Health Endpoint', () => {
  it('should return status 200 and ok message', async () => {
    const response = await request(app).get('/health');
    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});