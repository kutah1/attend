import request from 'supertest';
import app from '../../app.js';
import { setupTestDatabase, teardownTestDatabase } from '../test-utils.js';

jest.setTimeout(30000);

describe('Student Endpoints', () => {
  let schoolId;
  let classId;
  let studentId;
  
  beforeAll(async () => {
    await setupTestDatabase();

    // Create a test school and class
    const schoolResponse = await request(app)
      .post('/schools')
      .send({
        name: 'Test School for Students'
      });
    schoolId = schoolResponse.body.id;
    
    const classResponse = await request(app)
      .post('/classes')
      .send({
        name: 'Test Class for Students',
        school_id: schoolId
      });
    classId = classResponse.body.id;
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });
  
  it('should create a new student', async () => {
    const response = await request(app)
      .post('/students')
      .send({
        class_id: classId,
        school_id: schoolId,
        first_name: 'Test',
        last_name: 'Student'
      });
    
    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty('id');
    expect(response.body).toHaveProperty('student_code');
    expect(response.body.class_id).toBe(classId);
    expect(response.body.school_id).toBe(schoolId);
    
    studentId = response.body.id;
  });
  
  it('should get all students', async () => {
    const response = await request(app).get('/students');
    
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBeTruthy();
    expect(response.body.length).toBeGreaterThan(0);
  });
  
  it('should get students filtered by school_id', async () => {
    const response = await request(app).get(`/students?school_id=${schoolId}`);
    
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBeTruthy();
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0].school_id).toBe(schoolId);
  });
  
  it('should get students filtered by class_id', async () => {
    const response = await request(app).get(`/students?class_id=${classId}`);
    
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBeTruthy();
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0].class_id).toBe(classId);
  });
  
  it('should get a student by ID', async () => {
    const response = await request(app).get(`/students/${studentId}`);
    
    expect(response.statusCode).toBe(200);
    expect(response.body).toHaveProperty('id', studentId);
    expect(response.body.class_id).toBe(classId);
  });
});