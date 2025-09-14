const request = require('supertest');
const app = require('../src/app');
const databaseConfig = require('../src/config/database');
const User = require('../src/entities/User');

let server;
let token;

beforeAll(async () => {
  server = app.listen(4001);
  // Optionally, seed a headteacher user and get JWT token for auth
  // For now, assume middleware is mocked or bypassed for test
});

afterAll(async () => {
  await server.close();
});

describe('User Management Endpoints', () => {
  let userId;

  it('should create a new teacher', async () => {
    const res = await request(server)
      .post('/api/users')
      .send({
        email: 'teacher1@example.com',
        full_name: 'Teacher One',
        password: 'Password123',
        role: 'teacher'
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.user).toHaveProperty('id');
    userId = res.body.user.id;
  });

  it('should list all users', async () => {
    const res = await request(server).get('/api/users');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.users)).toBe(true);
  });

  it('should get a user by ID', async () => {
    const res = await request(server).get(`/api/users/${userId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.user).toHaveProperty('id', userId);
  });

  it('should update a user', async () => {
    const res = await request(server)
      .put(`/api/users/${userId}`)
      .send({ full_name: 'Teacher One Updated', role: 'headteacher' });
    expect(res.statusCode).toBe(200);
    expect(res.body.user.full_name).toBe('Teacher One Updated');
    expect(res.body.user.role).toBe('headteacher');
  });

  it('should delete a user', async () => {
    const res = await request(server).delete(`/api/users/${userId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe('User deleted');
  });
});
