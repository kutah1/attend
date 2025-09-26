import request from 'supertest';
import app from '../../app.js';
import { getDbConnection } from '../../config/db.js';
import { createUser } from '../test-utils.js';

describe('Gamification Endpoints', () => {
  let schoolId;
  let token;

  beforeAll(async () => {
    const db = await getDbConnection();
    await db.run('DELETE FROM teachers');
    await db.run('DELETE FROM students');
    await db.run('DELETE FROM classes');
    await db.run('DELETE FROM schools');
    await db.close();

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
      full_name: 'Head Teacher',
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

  it('should get the teacher leaderboard', async () => {
    const response = await request(app)
      .get(`/gamification/teacher-leaderboard?school_id=${schoolId}`)
      .set('Authorization', `Bearer ${token}`);
    
    expect(response.statusCode).toBe(200);
    expect(response.body).toHaveProperty('leaderboard');
  });
});