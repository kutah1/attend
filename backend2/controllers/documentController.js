import DocumentsLocal from '../models/DocumentsLocal.js';
import AuditLog from '../models/AuditLog.js';
import ConflictResolver from '../services/conflictResolver.js';

export const createDocument = async (req, res) => {
  try {
    const { file_path, file_name, file_type, is_downloaded, is_deleted } = req.body;
    const school_id = req.user.school_id; // Get school_id from auth token

    // Authorization: Only authenticated users can create documents for their school.
    if (!req.user || !school_id) {
      return res.status(403).json({ error: 'Unauthorized: School ID not found in authentication token.' });
    }

    if (!file_path || !file_name || !file_type) {
      return res.status(400).json({ error: 'File path, file name, and file type are required' });
    }

    // Validate file_type
    const allowedFileTypes = ['text/csv', 'application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml', 'image/bmp'];
    if (!allowedFileTypes.includes(file_type)) {
      return res.status(400).json({ error: `Invalid file type. Allowed values are: ${allowedFileTypes.join(', ')}` });
    }

    // Check for file_path uniqueness within the school
    const existingDocument = await DocumentsLocal.findByFilePathAndSchoolId(file_path, school_id);
    if (existingDocument) {
      return res.status(409).json({ error: 'A document with this file path already exists in this school.' });
    }

    const document = await DocumentsLocal.create({
      school_id,
      file_path,
      file_name,
      file_type,
      is_downloaded,
      is_deleted
    });

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('documents', document);
    }

    await AuditLog.log({
      school_id,
      actor: req.user.id,
      action: 'CREATE_DOCUMENT',
      details: JSON.stringify({ document_id: document.id, file_name: document.file_name })
    });

    res.status(201).json(document);
  } catch (error) {
    console.error('Error in createDocument:', error);
    res.status(500).json({ error: 'Failed to create document' });
  }
};

export const getDocuments = async (req, res) => {
  try {
    const { is_deleted } = req.query;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    // Authorization: Teachers can only see records for their school. Headteachers/Admins can see all.
    let school_id_filter = authenticated_school_id;
    if (authenticated_user_role === 'headteacher' || authenticated_user_role === 'admin') {
      // Headteachers/Admins can optionally filter by school_id from query, otherwise see all
      school_id_filter = req.query.school_id || undefined;
    }

    const filters = {};
    if (school_id_filter) filters.school_id = school_id_filter;
    if (is_deleted !== undefined) filters.is_deleted = is_deleted;

    const documents = await DocumentsLocal.findAll(filters);
    res.status(200).json(documents);
  } catch (error) {
    console.error('Error in getDocuments:', error);
    res.status(500).json({ error: 'Failed to retrieve documents' });
  }
};

export const getDocumentById = async (req, res) => {
  try {
    const { id } = req.params;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    const document = await DocumentsLocal.findById(id);

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Authorization: Teachers can only see records for their school. Headteachers/Admins can see all.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      if (document.school_id !== authenticated_school_id) {
        return res.status(403).json({ error: 'Unauthorized: You do not have permission to view this document.' });
      }
    }

    res.status(200).json(document);
  } catch (error) {
    console.error('Error in getDocumentById:', error);
    res.status(500).json({ error: 'Failed to retrieve document' });
  }
};

export const updateDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const { file_path, file_name, file_type, is_downloaded, is_deleted } = req.body;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    const existingDocument = await DocumentsLocal.findById(id);
    if (!existingDocument) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Authorization: Only headteachers/admins can update any document.
    // Teachers can only update documents within their school.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      if (existingDocument.school_id !== authenticated_school_id) {
        return res.status(403).json({ error: 'Unauthorized: You do not have permission to update this document.' });
      }
    }

    // Validate file_type if provided
    if (file_type) {
      const allowedFileTypes = ['text/csv', 'application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml', 'image/bmp'];
      if (!allowedFileTypes.includes(file_type)) {
        return res.status(400).json({ error: `Invalid file type. Allowed values are: ${allowedFileTypes.join(', ')}` });
      }
    }

    // Check for file_path uniqueness within the school if file_path is provided and changed
    if (file_path && file_path !== existingDocument.file_path) {
      const documentWithSameFilePath = await DocumentsLocal.findByFilePathAndSchoolId(file_path, authenticated_school_id);
      if (documentWithSameFilePath && documentWithSameFilePath.id !== id) {
        return res.status(409).json({ error: 'A document with this file path already exists in this school.' });
      }
    }

    const updatedDocument = await DocumentsLocal.update(id, {
      school_id: existingDocument.school_id, // school_id cannot be changed via update
      file_path,
      file_name,
      file_type,
      is_downloaded,
      is_deleted
    });

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('documents', updatedDocument);
    }

    await AuditLog.log({
      school_id: existingDocument.school_id,
      actor: req.user.id,
      action: 'UPDATE_DOCUMENT',
      details: JSON.stringify({ document_id: id, file_name: updatedDocument.file_name })
    });

    res.status(200).json(updatedDocument);
  } catch (error) {
    console.error('Error in updateDocument:', error);
    res.status(500).json({ error: 'Failed to update document' });
  }
};

export const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    const existingDocument = await DocumentsLocal.findById(id);
    if (!existingDocument) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Authorization: Only headteachers/admins can delete any document.
    // Teachers can only delete documents within their school.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      if (existingDocument.school_id !== authenticated_school_id) {
        return res.status(403).json({ error: 'Unauthorized: You do not have permission to delete this document.' });
      }
    }

    await DocumentsLocal.delete(id);

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('documents', { id, is_deleted: true });
    }

    await AuditLog.log({
      school_id: existingDocument.school_id,
      actor: req.user.id,
      action: 'DELETE_DOCUMENT',
      details: JSON.stringify({ document_id: id, file_name: existingDocument.file_name })
    });

    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteDocument:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
};