import express from 'express';
import * as documentController from '../controllers/documentController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Create a new document record
router.post('/', requireAuth, documentController.createDocument);

// Get all document records
router.get('/', requireAuth, documentController.getDocuments);

// Get a specific document record by ID
router.get('/:id', requireAuth, documentController.getDocumentById);

// Update a document record
router.put('/:id', requireAuth, documentController.updateDocument);

// Delete a document record
router.delete('/:id', requireAuth, documentController.deleteDocument);

export default router;