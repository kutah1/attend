import React, { createContext, useContext, useState, useCallback } from 'react';
import { versionedApi } from '../api/versionedApi';

const VersionControlContext = createContext(null);

export function VersionControlProvider({ children }) {
  const [versions, setVersions] = useState(new Map());
  const [conflicts, setConflicts] = useState(new Map());

  const trackVersion = useCallback((entityType, id, version) => {
    setVersions(prev => new Map(prev).set(`${entityType}:${id}`, version));
  }, []);

  const getVersion = useCallback((entityType, id) => {
    return versions.get(`${entityType}:${id}`);
  }, [versions]);

  const setConflict = useCallback((entityType, id, conflictData) => {
    setConflicts(prev => new Map(prev).set(`${entityType}:${id}`, conflictData));
  }, []);

  const resolveConflict = useCallback(async (entityType, id, resolution) => {
    try {
      const result = await versionedApi.resolveConflict(entityType, id, resolution);
      if (result.success) {
        trackVersion(entityType, id, result.data.version);
        setConflicts(prev => {
          const newConflicts = new Map(prev);
          newConflicts.delete(`${entityType}:${id}`);
          return newConflicts;
        });
      }
      return result;
    } catch (error) {
      console.error('Failed to resolve conflict:', error);
      return { success: false, error: error.message };
    }
  }, [trackVersion]);

  const value = {
    trackVersion,
    getVersion,
    setConflict,
    resolveConflict,
    conflicts,
    versions
  };

  return (
    <VersionControlContext.Provider value={value}>
      {children}
    </VersionControlContext.Provider>
  );
}

export const useVersionControl = () => {
  const context = useContext(VersionControlContext);
  if (!context) {
    throw new Error('useVersionControl must be used within a VersionControlProvider');
  }
  return context;
};

export default VersionControlContext;