import request from 'supertest';
import app from '../../app.js';

describe('School Endpoints', () => {
  let schoolId;
  
  it('should create a new school', async () => {
    const response = await request(app)
      .post('/schools')
      .send({
        name: 'Test School'
      });
    
    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty('id');
    expect(response.body.name).toBe('Test School');
    
    schoolId = response.body.id;
  });
  
  it('should get all schools', async () => {
    const response = await request(app).get('/schools');
    
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBeTruthy();
    expect(response.body.length).toBeGreaterThan(0);
  });
  
  it('should get a school by ID', async () => {
    const response = await request(app).get(`/schools/${schoolId}`);
    
    expect(response.statusCode).toBe(200);
    expect(response.body).toHaveProperty('id', schoolId);
    expect(response.body).toHaveProperty('name', 'Test School');
  });
});