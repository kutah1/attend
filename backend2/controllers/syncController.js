
import ImprovedSyncService from '../services/improvedSyncService.js';

class SyncController {
  static async pullChanges(req, res) {
    try {
      if (!req.isSupabaseAvailable) {
        return res.status(503).json({
          success: false,
          error: 'Cloud sync unavailable',
          message: 'Supabase connection is currently unavailable. Please try again later.'
        });
      }

      const result = await ImprovedSyncService.pullAllChanges();
      
      res.json({
        success: true,
        message: 'Pull sync to cloud completed',
        ...result
      });
    } catch (error) {
      console.error('Error pulling changes to cloud:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
}

export default SyncController;
