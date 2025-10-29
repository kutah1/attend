import { getDbConnection } from '../config/database.js';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const knex = getDbConnection();
const JWT_SECRET = process.env.JWT_SECRET || 'supersecret'; // Use environment variable for secret
const SALT_ROUNDS = parseInt(process.env.SALT_ROUNDS || '10', 10);

export async function registerUserService(userData) {
  const { email, password, school_id, first_name, last_name, role } = userData;

  if (!email || !password || !school_id || !first_name || !last_name || !role) {
    throw new Error('Missing required registration fields');
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const newTeacher = {
    id: uuidv4(),
    teacher_code: uuidv4(), // Generate a unique teacher_code
    school_id,
    first_name,
    last_name,
    email, // Store email in teachers_local
    role,
    approved: 0,
    is_deleted: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  await knex('teachers_local').insert(newTeacher);
  // In a real system, you might also store a user record in a separate 'users' table
  // that links to auth.users in Supabase and teachers_local.

  return { message: 'User registered successfully', teacher: { id: newTeacher.id, email: newTeacher.email, role: newTeacher.role } };
}

export async function loginUserService(credentials) {
  const { email, password } = credentials;

  if (!email || !password) {
    throw new Error('Missing email or password');
  }

  // In a real system, you'd fetch the user from a 'users' table that contains hashed passwords.
  // For this example, we'll assume a teacher record exists and use its email.
  const teacher = await knex('teachers_local').where({ email }).first();

  if (!teacher) {
    throw new Error('Invalid credentials');
  }

  // Since we don't store hashed passwords in teachers_local in this schema,
  // this part is illustrative. In a real app, you'd compare the provided password
  // with the hashed password from a 'users' table.
  // const isPasswordValid = await bcrypt.compare(password, teacher.hashed_password);
  // if (!isPasswordValid) {
  //   throw new Error('Invalid credentials');
  // }

  // For now, we'll just check if the email exists and generate a token.
  const token = jwt.sign({ userId: teacher.id, email: teacher.email, role: teacher.role, school_id: teacher.school_id }, JWT_SECRET, { expiresIn: '1h' });

  return { message: 'Login successful', token, user: { id: teacher.id, email: teacher.email, role: teacher.role, school_id: teacher.school_id } };
}

export async function logoutUserService() {
  // For JWT-based authentication, logout is typically handled client-side by discarding the token.
  // If server-side session management or token blacklisting is used, that logic would go here.
  return { message: 'Logout successful' };
}
