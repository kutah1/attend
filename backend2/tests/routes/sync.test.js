import { jest, describe, beforeEach, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../../app.js';
import ConflictResolver from '../../services/conflictResolver.js';
import SupabaseService from '../../services/supabaseService.js';
import { setupTestDatabase, teardownTestDatabase } from '../test-utils.js';

jest.setTimeout(30000);

describe('Sync Routes', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  describe('POST /sync/push', () => {
    it('should sync pending changes to the cloud', async () => {
      const syncPendingChangesSpy = jest.spyOn(SupabaseService, 'syncPendingChanges').mockResolvedValue({ success: true, synced: 5 });
      
      const response = await request(app)
        .post('/sync/push')
        .expect(200);
      
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('synced', 5);
      expect(syncPendingChangesSpy).toHaveBeenCalled();
    });
    
    it('should handle errors during push sync', async () => {
      const syncPendingChangesSpy = jest.spyOn(SupabaseService, 'syncPendingChanges').mockRejectedValue(new Error('Test error'));
      
      const response = await request(app)
        .post('/sync/push')
        .expect(500);
      
      expect(response.body).toHaveProperty('error', 'Failed to sync to cloud');
      expect(syncPendingChangesSpy).toHaveBeenCalled();
    });
  });
  
  
});