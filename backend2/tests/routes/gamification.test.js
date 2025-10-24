import request from 'supertest';
import app from '../../app.js';
import { createUser, setupTestDatabase, teardownTestDatabase } from '../test-utils.js';

jest.setTimeout(30000);

describe('Gamification Endpoints', () => {
  let schoolId;
  let token;

  beforeAll(async () => {
    await setupTestDatabase();

    // Create a test school first
    const schoolResponse = await request(app)
      .post('/schools')
      .send({
        name: 'Test School for Gamification',
        plan_code: 'pro'
      });
    
    schoolId = schoolResponse.body.id;

    // Create a headteacher and login to get a token
    const headteacher = await createUser({
      first_name: 'Head',
      last_name: 'Teacher',
      email: 'headteacher@example.com',
      role: 'headteacher',
      school_id: schoolId,
      teacher_code: 'TCHR-001',
      password: 'password123'
    });

    const loginResponse = await request(app)
      .post('/auth/login')
      .send({
        username: headteacher.teacher_code,
        password: 'password123'
      });
    token = loginResponse.body.token;
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('should get the teacher leaderboard', async () => {
    const response = await request(app)
      .get(`/gamification/teacher-leaderboard?school_id=${schoolId}`)
      .set('Authorization', `Bearer ${token}`);
    
    expect(response.statusCode).toBe(200);
    expect(response.body).toHaveProperty('leaderboard');
  });
});