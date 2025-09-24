import express from 'express';
import { getSupabaseStatus } from '../middleware/supabaseMiddleware.js';

const router = express.Router();

// Health check endpoint
router.get('/', (req, res) => {
  const supabaseStatus = getSupabaseStatus();
  
  res.status(200).json({
    status: 'ok',
    cloud_sync: {
      available: supabaseStatus.available,
      last_checked: supabaseStatus.lastChecked
    },
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

export default router;