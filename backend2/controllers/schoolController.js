import School from '../models/School.js';
import AuditLog from '../models/AuditLog.js';
import ConflictResolver from '../services/conflictResolver.js';
import Student from '../models/Student.js'; // Import Student model
import { createObjectCsvWriter as createCsvWriter } from 'csv-writer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ✅ Multer setup for file uploads
export const upload = multer({
  dest: path.join(__dirname, '../uploads/temp'), // Temporary directory for uploads
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv') {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  },
});

// ✅ Create a new school
export const createSchool = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({ error: 'Request body is missing' });
    }

    const { name, plan_code, slug } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'School name is required' });
    }

    if (!slug) {
      return res.status(400).json({ error: 'School slug is required' });
    }

    // Basic slug format validation (e.g., alphanumeric, hyphens allowed)
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return res.status(400).json({ error: 'School slug must be alphanumeric and can contain hyphens' });
    }

    // Check for unique slug
    const existingSchoolBySlug = await School.findBySlug(slug);
    if (existingSchoolBySlug) {
      return res.status(409).json({ error: 'School slug already exists' });
    }

    const allowedPlanCodes = ['FREE', 'BASIC', 'PREMIUM']; // Define your allowed plan codes
    if (plan_code && !allowedPlanCodes.includes(plan_code)) {
      return res.status(400).json({ error: `Invalid plan_code. Allowed values are: ${allowedPlanCodes.join(', ')}` });
    }

    const school = await School.create({ name, plan_code, slug });

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('school', school);
    }

    await AuditLog.log({
      school_id: school.id,
      actor: 'system',
      action: 'CREATE_SCHOOL',
      details: JSON.stringify({ name: school.name }),
    });

    res.status(201).json(school);
  } catch (error) {
    console.error('Error in createSchool:', error);
    res.status(500).json({ error: 'Failed to create school' });
  }
};

// ✅ Retrieve all schools
export const getSchools = async (req, res) => {
  try {
    const schools = await School.findAll();
    res.status(200).json(schools);
  } catch (error) {
    console.error('Error in getSchools:', error);
    res.status(500).json({ error: 'Failed to retrieve schools' });
  }
};

// ✅ Retrieve a school by ID
export const getSchoolById = async (req, res) => {
  try {
    const { id } = req.params;
    const school = await School.findById(id);

    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }

    res.status(200).json(school);
  } catch (error) {
    console.error('Error in getSchoolById:', error);
    res.status(500).json({ error: 'Failed to retrieve school' });
  }
};

// ✅ Update a school
export const updateSchool = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, plan_code, slug, is_deleted } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'School name is required' });
    }

    if (slug) {
      // Basic slug format validation (e.g., alphanumeric, hyphens allowed)
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        return res.status(400).json({ error: 'School slug must be alphanumeric and can contain hyphens' });
      }

      // Check for unique slug, excluding the current school
      const existingSchoolBySlug = await School.findBySlug(slug);
      if (existingSchoolBySlug && existingSchoolBySlug.id !== id) {
        return res.status(409).json({ error: 'School slug already exists' });
      }
    }

    const allowedPlanCodes = ['FREE', 'BASIC', 'PREMIUM']; // Define your allowed plan codes
    if (plan_code && !allowedPlanCodes.includes(plan_code)) {
      return res.status(400).json({ error: `Invalid plan_code. Allowed values are: ${allowedPlanCodes.join(', ')}` });
    }

    const existingSchool = await School.findById(id);
    if (!existingSchool) {
      return res.status(404).json({ error: 'School not found' });
    }

    const updatedSchool = await School.update(id, {
      name,
      plan_code,
      slug,
      is_deleted,
    });

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('school', updatedSchool);
    }

    await AuditLog.log({
      school_id: id,
      actor: 'system',
      action: 'UPDATE_SCHOOL',
      details: JSON.stringify({
        before: {
          name: existingSchool.name,
          plan_code: existingSchool.plan_code,
          slug: existingSchool.slug,
          is_deleted: existingSchool.is_deleted,
        },
        after: { name, plan_code, slug, is_deleted },
      }),
    });

    res.status(200).json(updatedSchool);
  } catch (error) {
    console.error('Error in updateSchool:', error);
    res.status(500).json({ error: 'Failed to update school' });
  }
};

// ✅ Delete a school
export const deleteSchool = async (req, res) => {
  try {
    const { id } = req.params;

    const existingSchool = await School.findById(id);
    if (!existingSchool) {
      return res.status(404).json({ error: 'School not found' });
    }

    await School.delete(id);

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('school', { id, deleted: true });
    }

    await AuditLog.log({
      school_id: id,
      actor: 'system',
      action: 'DELETE_SCHOOL',
      details: JSON.stringify({ name: existingSchool.name }),
    });

    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteSchool:', error);
    res.status(500).json({ error: 'Failed to delete school' });
  }
};

// Export students by school
export const exportStudentsBySchool = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify school exists
    const school = await School.findById(id);
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }

    // Get all students for the school
    const students = await Student.findAll({ school_id: id });
    
    if (!students.length) {
      return res.status(404).json({ error: 'No students found for this school' });
    }

    // Prepare data for CSV export
    const studentsForCsv = students.map(student => ({
      id: student.id,
      student_code: student.student_code,
      first_name: student.first_name,
      last_name: student.last_name,
      class_id: student.class_id,
      status: student.status,
      enrolled_at: student.enrolled_at,
    }));

    // Set up CSV writer
    const csvWriter = createCsvWriter({
      path: path.join(__dirname, `../uploads/temp/school_${id}_students.csv`),
      header: [
        { id: 'id', title: 'ID' },
        { id: 'student_code', title: 'Student Code' },
        { id: 'first_name', title: 'First Name' },
        { id: 'last_name', title: 'Last Name' },
        { id: 'class_id', title: 'Class ID' },
        { id: 'status', title: 'Status' },
        { id: 'enrolled_at', title: 'Enrolled At' },
      ]
    });

    // Write data to CSV
    await csvWriter.writeRecords(studentsForCsv);

    // Send file
    res.download(path.join(__dirname, `../uploads/temp/school_${id}_students.csv`), (err) => {
      if (err) {
        console.error('Error sending file:', err);
        return res.status(500).json({ error: 'Error sending file' });
      }
      // Clean up file after sending
      fs.unlink(path.join(__dirname, `../uploads/temp/school_${id}_students.csv`), (err) => {
        if (err) console.error('Error deleting temporary file:', err);
      });
    });

  } catch (error) {
    console.error('Error in exportStudentsBySchool:', error);
    res.status(500).json({ error: 'Failed to export students' });
  }
};

// Import classes by school
export const importClassesBySchool = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify school exists
    const school = await School.findById(id);
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No CSV file uploaded' });
    }

    // Process CSV file here
    // This is a placeholder - you'll need to implement the actual CSV processing logic
    res.status(200).json({ message: 'Classes import started' });

    // Clean up uploaded file
    fs.unlink(req.file.path, (err) => {
      if (err) console.error('Error deleting temporary file:', err);
    });

  } catch (error) {
    console.error('Error in importClassesBySchool:', error);
    res.status(500).json({ error: 'Failed to import classes' });
  }
};

// Import teachers by school
export const importTeachersBySchool = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify school exists
    const school = await School.findById(id);
    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No CSV file uploaded' });
    }

    // Process CSV file here
    // This is a placeholder - you'll need to implement the actual CSV processing logic
    res.status(200).json({ message: 'Teachers import started' });

    // Clean up uploaded file
    fs.unlink(req.file.path, (err) => {
      if (err) console.error('Error deleting temporary file:', err);
    });

  } catch (error) {
    console.error('Error in importTeachersBySchool:', error);
    res.status(500).json({ error: 'Failed to import teachers' });
  }
};
