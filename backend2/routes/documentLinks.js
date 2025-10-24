import express from 'express';
import * as documentLinkController from '../controllers/documentLinkController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Create a new document link record
router.post('/', requireAuth, documentLinkController.createDocumentLink);

// Get all document link records
router.get('/', requireAuth, documentLinkController.getDocumentLinks);

// Get a specific document link record by ID
router.get('/:id', requireAuth, documentLinkController.getDocumentLinkById);

// Delete a document link record
router.delete('/:id', requireAuth, documentLinkController.deleteDocumentLink);

export default router;