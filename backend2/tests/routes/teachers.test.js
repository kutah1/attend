import request from 'supertest';
import app from '../../app.js';

describe('Teacher Endpoints', () => {
  let schoolId;
  let teacherId;
  
  beforeAll(async () => {
    // Create a test school first
    const schoolResponse = await request(app)
      .post('/schools')
      .send({
        name: 'Test School for Teachers'
      });
    
    schoolId = schoolResponse.body.id;
  });
  
  it('should register a new teacher', async () => {
    const response = await request(app)
      .post('/teachers')
      .send({
        full_name: 'John Doe',
        email: 'john@example.com',
        role: 'teacher',
        school_id: schoolId
      });
    
    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty('id');
    expect(response.body).toHaveProperty('teacher_code');
    expect(response.body.approved).toBe(false);
    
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
    const response = await request(app).post(`/teachers/${teacherId}/approve`);
    
    expect(response.statusCode).toBe(200);
    expect(response.body).toHaveProperty('id', teacherId);
    expect(response.body.approved).toBe(true);
  });
});