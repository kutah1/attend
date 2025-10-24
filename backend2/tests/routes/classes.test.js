import request from 'supertest';
import app from '../../app.js';
import { setupTestDatabase, teardownTestDatabase } from '../test-utils.js';

jest.setTimeout(30000);

describe('Class Endpoints', () => {
  let schoolId;
  let classId;
  
  beforeAll(async () => {
    await setupTestDatabase();
    // Create a test school first
    const schoolResponse = await request(app)
      .post('/schools')
      .send({
        name: 'Test School for Classes'
      });
    
    schoolId = schoolResponse.body.id;
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });
  
  it('should create a new class', async () => {
    const response = await request(app)
      .post('/classes')
      .send({
        name: 'Class 1A',
        school_id: schoolId
      });
    
    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty('id');
    expect(response.body.name).toBe('Class 1A');
    
    classId = response.body.id;
  });
  
  it('should get all classes', async () => {
    const response = await request(app).get('/classes');
    
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBeTruthy();
    expect(response.body.length).toBeGreaterThan(0);
  });
  
  it('should get classes filtered by school_id', async () => {
    const response = await request(app).get(`/classes?school_id=${schoolId}`);
    
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBeTruthy();
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0].school_id).toBe(schoolId);
  });
  
  it('should get a class by ID', async () => {
    const response = await request(app).get(`/classes/${classId}`);
    
    expect(response.statusCode).toBe(200);
    expect(response.body).toHaveProperty('id', classId);
    expect(response.body).toHaveProperty('name', 'Class 1A');
  });
});