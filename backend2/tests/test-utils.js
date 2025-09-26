import { getDbConnection } from '../config/db.js';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

export const createUser = async (userData) => {
  const db = await getDbConnection();
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(userData.password, salt);
  const id = uuidv4();

  await db.run(
    'INSERT INTO teachers (id, full_name, email, role, school_id, teacher_code, password_hash, approved) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, userData.full_name, userData.email, userData.role, userData.school_id, userData.teacher_code, passwordHash, 1]
  );

  const teacher = await db.get('SELECT * FROM teachers WHERE id = ?', [id]);

  await db.close();

  return teacher;
};