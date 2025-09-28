import AuditLog from '../models/AuditLog.js';

export const getAuditLogs = async (req, res) => {
  try {
    const { school_id, limit } = req.query;
    const actor = req.user.id; // Assuming actor is the authenticated user's ID

    if (!school_id) {
      return res.status(400).json({ error: 'School ID is required' });
    }

    const logs = await AuditLog.getRecentLogs(school_id, limit, actor);

    res.status(200).json(logs);
  } catch (error) {
    console.error('Error in getAuditLogs:', error);
    res.status(500).json({ error: error.message });
  }
};