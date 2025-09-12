import { useState, useCallback, useEffect } from 'react';
import { versionedApi } from '../api/versionedApi';

/**
 * Custom hook for managing versioned data with conflict resolution
 */
const useVersionedData = (entityType, initialData = null) => {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [conflict, setConflict] = useState(null);

  const fetchData = useCallback(async (id) => {
    setLoading(true);
    setError(null);
    try {
      const response = await versionedApi[`get${entityType}`](id);
      setData(response.data);
      setConflict(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  const updateData = useCallback(async (id, updates) => {
    setLoading(true);
    setError(null);
    try {
      const response = await versionedApi[`update${entityType}`](id, updates);
      
      if (response.conflict) {
        setConflict({
          clientData: updates,
          serverData: response.serverData,
          resolution: response.resolution,
          lastSync: response.lastSync
        });
        return false;
      }

      setData(response.data);
      setConflict(null);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  const resolveConflict = useCallback(async (id, resolution) => {
    setLoading(true);
    setError(null);
    try {
      const response = await versionedApi.resolveConflict(entityType.toLowerCase(), id, resolution);
      setData(response.data);
      setConflict(null);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  const getVersionHistory = useCallback(async (id) => {
    try {
      return await versionedApi[`get${entityType}History`](id);
    } catch (err) {
      setError(err.message);
      return [];
    }
  }, [entityType]);

  const batchUpdate = useCallback(async (records) => {
    setLoading(true);
    setError(null);
    try {
      const response = await versionedApi[`batchUpdate${entityType}`](records);
      return response;
    } catch (err) {
      setError(err.message);
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }, [entityType]);

  return {
    data,
    loading,
    error,
    conflict,
    fetchData,
    updateData,
    resolveConflict,
    getVersionHistory,
    batchUpdate
  };
};

export default useVersionedData;