import Student from '../models/Student.js';
import Class from '../models/Class.js';
import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';
import ConflictResolver from '../services/conflictResolver.js';
import ImportStagingLocal from '../models/ImportStagingLocal.js';
import multer from 'multer';
import csv from 'csv-parser';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Multer setup for file uploads
export const upload = multer({
  dest: path.join(__dirname, '../uploads/temp'), // Temporary directory for uploads
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv') {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  }
});

export const createStudent = async (req, res) => {
  try {
    const { class_id, school_id, first_name, last_name, student_code, status, enrolled_at } = req.body;
    
    // Validate input
    if (!class_id || !school_id || !student_code || !first_name || !last_name) {
      return res.status(400).json({ error: 'Class ID, school ID, student code, first name, and last name are required' });
    }
    
    // Verify that the school exists
    const school = await School.findById(school_id);
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }
    
    // Verify that the class exists
    const classRecord = await Class.findById(class_id);
    if (!classRecord) {
      return res.status(404).json({ error: 'Class not found' });
    }
    
    // Authorization: Only headteachers or admins can create students.
    if (!req.user || (req.user.role !== 'headteacher' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can create students.' });
    }

    // Check if a student with this student_code already exists in this school
    const existingStudent = await Student.findByStudentCodeAndSchoolId(student_code, school_id);
    if (existingStudent) {
      return res.status(409).json({ 
        error: 'A student with this student code already exists in this school',
        field: 'student_code' 
      });
    }

    const allowedStatuses = ['enrolled', 'pending_approval', 'rejected']; // Define allowed statuses
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed values are: ${allowedStatuses.join(', ')}` });
    }
    
    // Store both PII and non-PII data in local SQLite database
    const student = await Student.create({
      class_id,
      school_id,
      first_name,
      last_name,
      student_code,
      status,
      enrolled_at
    });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('student', student);
    }
    
    // Log the action
    await AuditLog.log({
      school_id,
      actor: 'system',
      action: 'CREATE_STUDENT',
      details: JSON.stringify({ 
        student_code: student.student_code,
        class_id 
      })
    });
    
    res.status(201).json(student);
  } catch (error) {
    console.error('Error in createStudent:', error);
    res.status(500).json({ error: 'Failed to create student' });
  }
};

export const getStudents = async (req, res) => {
  try {
    const { school_id, class_id } = req.query;
    const filters = {};
    
    if (school_id) filters.school_id = school_id;
    if (class_id) filters.class_id = class_id;
    
    const students = await Student.findAll(filters);
    res.status(200).json(students);
  } catch (error) {
    console.error('Error in getStudents:', error);
    res.status(500).json({ error: 'Failed to retrieve students' });
  }
};

export const getStudentById = async (req, res) => {
  try {
    const { id } = req.params;
    const student = await Student.findById(id);
    
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    res.status(200).json(student);
  } catch (error) {
    console.error('Error in getStudentById:', error);
    res.status(500).json({ error: 'Failed to retrieve student' });
  }
};

export const updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const { class_id, first_name, last_name, status, enrolled_at, is_deleted } = req.body;
    
    // Authorization: Only headteachers or admins can update students.
    if (!req.user || (req.user.role !== 'headteacher' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can update students.' });
    }

    const allowedStatuses = ['enrolled', 'pending_approval', 'rejected']; // Define allowed statuses
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed values are: ${allowedStatuses.join(', ')}` });
    }
    
    // Validate input
    if (!class_id) {
      return res.status(400).json({ error: 'Class ID is required' });
    }
    
    // Check if student exists
    const existingStudent = await Student.findById(id);
    if (!existingStudent) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    const updatedStudent = await Student.update(id, { class_id, first_name, last_name, status, enrolled_at, is_deleted });

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('student', updatedStudent);
    }
    
    // Log the action
    await AuditLog.log({
      school_id: existingStudent.school_id,
      actor: 'system',
      action: 'UPDATE_STUDENT',
      details: JSON.stringify({ 
        before: { first_name: existingStudent.first_name, last_name: existingStudent.last_name, status: existingStudent.status, enrolled_at: existingStudent.enrolled_at, is_deleted: existingStudent.is_deleted },
        after: { first_name, last_name, status, enrolled_at, is_deleted }
      })
    });
    
    res.status(200).json(updatedStudent);
  } catch (error) {
    console.error('Error in updateStudent:', error);
    res.status(500).json({ error: 'Failed to update student' });
  }
};

export const deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if student exists
    const existingStudent = await Student.findById(id);
    if (!existingStudent) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    // Authorization: Only headteachers or admins can delete students.
    if (!req.user || (req.user.role !== 'headteacher' && req.user.role !== 'admin')) {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can delete students.' });
    }
    
    await Student.delete(id);

    // Sync to Supabase
    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('student', { id, deleted: true });
    }
    
    // Log the action
    await AuditLog.log({
      school_id: existingStudent.school_id,
      actor: 'system',
      action: 'DELETE_STUDENT',
      details: JSON.stringify({ student_code: existingStudent.student_code })
    });
    
    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteStudent:', error);
    res.status(500).json({ error: 'Failed to delete student' });
  }
};

export const importStudents = async (req, res) => {
  try {
    // Use multer to handle file upload
    await new Promise((resolve, reject) => {
      upload.single('csvFile')(req, res, (err) => {
        if (err) {
          return reject(err);
        }
        resolve();
      });
    });

    if (!req.file) {
      return res.status(400).json({ error: 'No CSV file uploaded' });
    }

    const { school_id } = req.body;
    const authenticated_school_id = req.user.school_id;

    if (!school_id || school_id !== authenticated_school_id) {
      return res.status(403).json({ error: 'Access denied. Cannot import students for another school.' });
    }

    const studentsToImport = [];
    const filePath = req.file.path;

    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        // Basic validation for required fields in CSV
        if (!row.first_name || !row.last_name || !row.student_code || !row.class_id) {
          console.warn('Skipping row due to missing required fields:', row);
          return;
        }
        studentsToImport.push({
          first_name: row.first_name,
          last_name: row.last_name,
          student_code: row.student_code,
          class_id: row.class_id,
          school_id: school_id,
          status: row.status || 'pending_approval', // Default status
          enrolled_at: row.enrolled_at || new Date().toISOString()
        });
      })
      .on('end', async () => {
        // Clean up the uploaded file
        await fs.promises.unlink(filePath);

        if (studentsToImport.length === 0) {
          return res.status(400).json({ error: 'No valid student records found in CSV' });
        }

        try {
          const importRecord = await ImportStagingLocal.create({
            school_id,
            data_type: 'student',
            raw_data_json: studentsToImport,
            status: 'pending_sync',
            created_by: req.user.teacher_code // Assuming teacher_code is available in req.user
          });

          // Log the action
          await AuditLog.log({
            school_id,
            actor: req.user.id,
            action: 'INITIATE_STUDENT_IMPORT',
            details: JSON.stringify({ count: studentsToImport.length, staging_id: importRecord.id })
          });

          res.status(202).json({ message: 'Student import initiated successfully', staging_id: importRecord.id });
        } catch (dbError) {
          console.error('Error saving import staging record:', dbError);
          res.status(500).json({ error: 'Failed to process student import' });
        }
      })
      .on('error', (csvError) => {
        console.error('Error parsing CSV:', csvError);
        res.status(500).json({ error: 'Failed to parse CSV file' });
      });
  } catch (error) {
    console.error('Error in importStudents:', error);
    if (error.message === 'Only CSV files are allowed') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to import students' });
  }
};