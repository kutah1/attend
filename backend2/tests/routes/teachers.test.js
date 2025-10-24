import request from 'supertest';
import app from '../../app.js';
import { createUser, setupTestDatabase, teardownTestDatabase } from '../test-utils.js';

jest.setTimeout(30000);

describe('Teacher Endpoints', () => {
  let schoolId;
  let teacherId;
  let token;

  beforeAll(async () => {
    await setupTestDatabase();

    // Create a test school first
    const schoolResponse = await request(app)
      .post('/schools')
      .send({
        name: 'Test School for Teachers'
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
  
  it('should register a new teacher', async () => {
    const response = await request(app)
      .post('/teachers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        role: 'teacher',
        school_id: schoolId,
        password: 'password123'
      });
    
    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty('id');
    expect(response.body).toHaveProperty('teacher_code');
    expect(response.body.approved).toBe(0);
    
    teacherId = response.body.id;
  });
  
  it('should get all teachers', async () => {
    const response = await request(app).get('/teachers');
    
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBeTruthy();
    expect(response.body.length).toBeGreaterThan(0);
  });
  
  it('should get teachers filtered by school_id', async () => {
    const response = await request(app).get(`/teachers?school_id=${schoolId}`);
    
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBeTruthy();
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0].school_id).toBe(schoolId);
  });
  
  it('should get a teacher by ID', async () => {
    const response = await request(app).get(`/teachers/${teacherId}`);
    
    expect(response.statusCode).toBe(200);
    expect(response.body).toHaveProperty('id', teacherId);
  });
  
  it('should approve a teacher', async () => {
    const response = await request(app)
      .post(`/teachers/${teacherId}/approve`)
      .set('Authorization', `Bearer ${token}`);
    
    expect(response.statusCode).toBe(200);
    expect(response.body).toHaveProperty('id', teacherId);
    expect(response.body.approved).toBe(1);
  });
});