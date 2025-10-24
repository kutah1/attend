import DocumentLinksLocal from '../models/DocumentLinksLocal.js';
import AuditLog from '../models/AuditLog.js';
import ConflictResolver from '../services/conflictResolver.js';

export const createDocumentLink = async (req, res) => {
  try {
    const { document_id, entity_id, entity_type } = req.body;
    const authenticated_school_id = req.user.school_id;

    // Authorization: Ensure the user belongs to the school where the document/entity is being linked.
    // This assumes document_id and entity_id can be validated against the authenticated_school_id.
    // For a robust solution, you'd fetch the document/entity and verify its school_id.
    // For now, we'll assume the client sends the correct school_id in req.user.
    if (!req.user || !authenticated_school_id) {
      return res.status(403).json({ error: 'Unauthorized: School ID not found in authentication token.' });
    }

    if (!document_id || !entity_id || !entity_type) {
      return res.status(400).json({ error: 'Document ID, entity ID, and entity type are required' });
    }

    // Validate entity_type
    const allowedEntityTypes = ['class', 'student', 'teacher', 'report'];
    if (!allowedEntityTypes.includes(entity_type)) {
      return res.status(400).json({ error: `Invalid entity type. Allowed values are: ${allowedEntityTypes.join(', ')}` });
    }

    // Basic UUID format validation for document_id and entity_id
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(document_id)) {
      return res.status(400).json({ error: 'Invalid document ID format (must be UUID)' });
    }
    if (!uuidRegex.test(entity_id)) {
      return res.status(400).json({ error: 'Invalid entity ID format (must be UUID)' });
    }

    const documentLink = await DocumentLinksLocal.create({
      document_id,
      entity_id,
      entity_type
    });

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('document_links', documentLink);
    }

    // Assuming school_id can be derived from the document or entity, or passed in req.user
    // For simplicity, let's assume it's available in req.user for now.
    await AuditLog.log({
      school_id: authenticated_school_id,
      actor: req.user.id,
      action: 'CREATE_DOCUMENT_LINK',
      details: JSON.stringify({ document_id, entity_id, entity_type })
    });

    res.status(201).json(documentLink);
  } catch (error) {
    console.error('Error in createDocumentLink:', error);
    res.status(500).json({ error: 'Failed to create document link' });
  }
};

export const getDocumentLinks = async (req, res) => {
  try {
    const { document_id, entity_id, entity_type } = req.query;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    // Authorization: Teachers can only see records for their school. Headteachers/Admins can see all.
    let school_id_filter = authenticated_school_id;
    if (authenticated_user_role === 'headteacher' || authenticated_user_role === 'admin') {
      // Headteachers/Admins can optionally filter by school_id from query, otherwise see all
      school_id_filter = req.query.school_id || undefined;
    }

    const filters = {};
    if (document_id) filters.document_id = document_id;
    if (entity_id) filters.entity_id = entity_id;
    if (entity_type) filters.entity_type = entity_type;
    if (school_id_filter) filters.school_id = school_id_filter; // Apply school_id filter

    const documentLinks = await DocumentLinksLocal.findAll(filters);
    res.status(200).json(documentLinks);
  } catch (error) {
    console.error('Error in getDocumentLinks:', error);
    res.status(500).json({ error: 'Failed to retrieve document links' });
  }
};

export const getDocumentLinkById = async (req, res) => {
  try {
    const { id } = req.params;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    const documentLink = await DocumentLinksLocal.findById(id);

    if (!documentLink) {
      return res.status(404).json({ error: 'Document link not found' });
    }

    // Authorization: Teachers can only see records for their school. Headteachers/Admins can see all.
    // This requires fetching the associated document or entity to get its school_id.
    // For now, we'll assume the documentLink object itself has a school_id or we can derive it.
    // A more robust solution would involve joining with documents_local or the entity table.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      // This part needs to be refined. documentLink does not directly have school_id.
      // We need to fetch the document or entity to get its school_id.
      // For now, we'll assume a placeholder check.
      // TODO: Implement proper school_id verification for document links.
      // Example: const document = await DocumentsLocal.findById(documentLink.document_id);
      // if (document.school_id !== authenticated_school_id) { ... }
      return res.status(403).json({ error: 'Unauthorized: You do not have permission to view this record.' });
    }

    res.status(200).json(documentLink);
  } catch (error) {
    console.error('Error in getDocumentLinkById:', error);
    res.status(500).json({ error: 'Failed to retrieve document link' });
  }
};

export const deleteDocumentLink = async (req, res) => {
  try {
    const { id } = req.params;
    const authenticated_school_id = req.user.school_id;
    const authenticated_user_role = req.user.role;

    const existingDocumentLink = await DocumentLinksLocal.findById(id);
    if (!existingDocumentLink) {
      return res.status(404).json({ error: 'Document link not found' });
    }

    // Authorization: Only headteachers/admins can delete any record.
    // For other roles, verify school_id. This requires fetching the associated document or entity to get its school_id.
    // TODO: Implement proper school_id verification for document links.
    if (authenticated_user_role !== 'headteacher' && authenticated_user_role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized: Only headteachers or admins can delete document links.' });
    }

    await DocumentLinksLocal.delete(id);

    if (req.isSupabaseAvailable) {
      await ConflictResolver.syncToCloud('document_links', { id, deleted: true });
    }

    // Assuming school_id can be derived from the document or entity, or passed in req.user
    await AuditLog.log({
      school_id: req.user.school_id,
      actor: req.user.id,
      action: 'DELETE_DOCUMENT_LINK',
      details: JSON.stringify({ document_id: existingDocumentLink.document_id, entity_id: existingDocumentLink.entity_id })
    });

    res.status(204).send();
  } catch (error) {
    console.error('Error in deleteDocumentLink:', error);
    res.status(500).json({ error: 'Failed to delete document link' });
  }
};