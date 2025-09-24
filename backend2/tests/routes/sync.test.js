import request from 'supertest';
import app from '../app.js';
import ConflictResolver from '../services/conflictResolver.js';
import SupabaseService from '../services/supabaseService.js';

// Mock the SupabaseService and ConflictResolver
jest.mock('../services/supabaseService.js', () => ({
  syncPendingChanges: jest.fn(),
  syncFromSupabase: jest.fn()
}));

jest.mock('../services/conflictResolver.js', () => ({
  syncFromCloud: jest.fn()
}));

describe('Sync Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  describe('POST /sync/push', () => {
    it('should sync pending changes to the cloud', async () => {
      SupabaseService.syncPendingChanges.mockResolvedValue({ success: true, count: 5 });
      
      const response = await request(app)
        .post('/sync/push')
        .expect(200);
      
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('sync_count', 5);
      expect(SupabaseService.syncPendingChanges).toHaveBeenCalled();
    });
    
    it('should handle errors during push sync', async () => {
      SupabaseService.syncPendingChanges.mockRejectedValue(new Error('Test error'));
      
      const response = await request(app)
        .post('/sync/push')
        .expect(500);
      
      expect(response.body).toHaveProperty('error', 'Failed to sync to cloud');
      expect(SupabaseService.syncPendingChanges).toHaveBeenCalled();
    });
  });
  
  describe('POST /sync/pull', () => {
    it('should sync data from the cloud without conflicts', async () => {
      ConflictResolver.syncFromCloud.mockResolvedValue({ 
        success: true, 
        conflicts: [] 
      });
      
      const response = await request(app)
        .post('/sync/pull')
        .expect(200);
      
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message', 'Sync from cloud completed successfully');
      expect(ConflictResolver.syncFromCloud).toHaveBeenCalled();
    });
    
    it('should handle conflicts during pull sync', async () => {
      ConflictResolver.syncFromCloud.mockResolvedValue({ 
        success: true, 
        conflicts: [
          { 
            local: { id: '1', status: 'present' }, 
            cloud: { id: '1', status: 'absent' } 
          }
        ] 
      });
      
      const response = await request(app)
        .post('/sync/pull')
        .expect(200);
      
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message', 'Sync from cloud completed with conflicts');
      expect(response.body).toHaveProperty('conflicts', 1);
      expect(ConflictResolver.syncFromCloud).toHaveBeenCalled();
    });
    
    it('should handle errors during pull sync', async () => {
      ConflictResolver.syncFromCloud.mockRejectedValue(new Error('Test error'));
      
      const response = await request(app)
        .post('/sync/pull')
        .expect(500);
      
      expect(response.body).toHaveProperty('error', 'Failed to sync from cloud');
      expect(ConflictResolver.syncFromCloud).toHaveBeenCalled();
    });
  });
});