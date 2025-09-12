import React, { createContext, useContext, useReducer, useCallback } from 'react';
import debug from 'debug';
import useLocalStorage from '../hooks/useLocalStorage';
import { enhancedApi } from '../api/enhancedApi';

const log = debug('app:contexts:VersionControlContext');

const VersionControlContext = createContext(null);

const actionTypes = {
    TRACK_VERSION: 'TRACK_VERSION',
    SET_CONFLICT: 'SET_CONFLICT',
    RESOLVE_CONFLICT_START: 'RESOLVE_CONFLICT_START',
    RESOLVE_CONFLICT_SUCCESS: 'RESOLVE_CONFLICT_SUCCESS',
    RESOLVE_CONFLICT_FAILURE: 'RESOLVE_CONFLICT_FAILURE',
    CLEAR_CONFLICT: 'CLEAR_CONFLICT',
};

const initialState = {
    versions: {},
    conflicts: {},
    isLoading: false,
    error: null,
};

const versionControlReducer = (state, action) => {
    log('Dispatching action: %s', action.type);
    const { entityType, id } = action.payload;
    const key = `${entityType}:${id}`;

    switch (action.type) {
        case actionTypes.TRACK_VERSION:
            return {
                ...state,
                versions: { ...state.versions, [key]: action.payload.version },
            };
        case actionTypes.SET_CONFLICT:
            return {
                ...state,
                conflicts: { ...state.conflicts, [key]: action.payload.conflictData },
            };
        case actionTypes.RESOLVE_CONFLICT_START:
            return { ...state, isLoading: true, error: null };
        case actionTypes.RESOLVE_CONFLICT_SUCCESS: {
            const newConflicts = { ...state.conflicts };
            delete newConflicts[key];
            return {
                ...state,
                isLoading: false,
                versions: { ...state.versions, [key]: action.payload.version },
                conflicts: newConflicts,
            };
        }
        case actionTypes.RESOLVE_CONFLICT_FAILURE:
            return { ...state, isLoading: false, error: action.payload.error };
        case actionTypes.CLEAR_CONFLICT: {
            const newConflicts = { ...state.conflicts };
            delete newConflicts[key];
            return { ...state, conflicts: newConflicts };
        }
        default:
            return state;
    }
};

export function VersionControlProvider({ children }) {
    const [storedVersions, setStoredVersions] = useLocalStorage('versions', {});
    const [storedConflicts, setStoredConflicts] = useLocalStorage('conflicts', {});

    const [state, dispatch] = useReducer(versionControlReducer, {
        ...initialState,
        versions: storedVersions,
        conflicts: storedConflicts,
    });

    // Persist state changes to localStorage
    React.useEffect(() => {
        setStoredVersions(state.versions);
    }, [state.versions, setStoredVersions]);

    React.useEffect(() => {
        setStoredConflicts(state.conflicts);
    }, [state.conflicts, setStoredConflicts]);

    const trackVersion = useCallback((entityType, id, version) => {
        log('Tracking version for %s:%s -> %s', entityType, id, version);
        dispatch({ type: actionTypes.TRACK_VERSION, payload: { entityType, id, version } });
    }, []);

    const getVersion = useCallback((entityType, id) => {
        const key = `${entityType}:${id}`;
        return state.versions[key];
    }, [state.versions]);

    const setConflict = useCallback((entityType, id, conflictData) => {
        log('Setting conflict for %s:%s -> %o', entityType, id, conflictData);
        dispatch({ type: actionTypes.SET_CONFLICT, payload: { entityType, id, conflictData } });
    }, []);

    const clearConflict = useCallback((entityType, id) => {
        log('Clearing conflict for %s:%s', entityType, id);
        dispatch({ type: actionTypes.CLEAR_CONFLICT, payload: { entityType, id } });
    }, []);

    const resolveConflict = useCallback(async (entityType, id, resolution) => {
        log('Attempting to resolve conflict for %s:%s with resolution: %s', entityType, id, resolution);
        dispatch({ type: actionTypes.RESOLVE_CONFLICT_START, payload: { entityType, id } });
        try {
            const result = await enhancedApi.resolveConflict(entityType, id, resolution);
            if (result.success) {
                log('Conflict resolved successfully for %s:%s. New version: %s', entityType, id, result.data.version);
                dispatch({
                    type: actionTypes.RESOLVE_CONFLICT_SUCCESS,
                    payload: { entityType, id, version: result.data.version },
                });
            } else {
                throw new Error(result.error || 'Unknown error during conflict resolution.');
            }
            return result;
        } catch (error) {
            log('Failed to resolve conflict for %s:%s: %o', entityType, id, error);
            dispatch({ type: actionTypes.RESOLVE_CONFLICT_FAILURE, payload: { entityType, id, error: error.message } });
            return { success: false, error: error.message };
        }
    }, []);

    const value = {
        ...state,
        trackVersion,
        getVersion,
        setConflict,
        clearConflict,
        resolveConflict,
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