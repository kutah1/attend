import { useState, useEffect, useCallback, useReducer } from 'react';
import { useVersionControl } from '../contexts/VersionControlContext';
import enhancedApi from '../api/enhancedApi';
import debug from 'debug';

const log = debug('app:hooks:useApi');

const actionTypes = {
  FETCH_START: 'FETCH_START',
  FETCH_SUCCESS: 'FETCH_SUCCESS',
  FETCH_FAILURE: 'FETCH_FAILURE',
  MUTATE_START: 'MUTATE_START',
  MUTATE_SUCCESS: 'MUTATE_SUCCESS',
  MUTATE_FAILURE: 'MUTATE_FAILURE',
  HANDLE_CONFLICT: 'HANDLE_CONFLICT',
  CLEAR_ERROR: 'CLEAR_ERROR',
};

const initialState = {
  data: null,
  isLoading: false,
  error: null,
  conflict: null,
};

const apiReducer = (state, action) => {
  log('Dispatching action: %s', action.type);
  switch (action.type) {
    case actionTypes.FETCH_START:
    case actionTypes.MUTATE_START:
      return { ...state, isLoading: true, error: null, conflict: null };
    case actionTypes.FETCH_SUCCESS:
    case actionTypes.MUTATE_SUCCESS:
      return { ...state, isLoading: false, data: action.payload };
    case actionTypes.FETCH_FAILURE:
    case actionTypes.MUTATE_FAILURE:
      return { ...state, isLoading: false, error: action.payload };
    case actionTypes.HANDLE_CONFLICT:
      return { ...state, isLoading: false, conflict: action.payload };
    case actionTypes.CLEAR_ERROR:
      return { ...state, error: null };
    default:
      return state;
  }
};

/**
 * A comprehensive hook for interacting with a specific API entity.
 * It manages loading, error, data, and conflict states.
 *
 * @param {string} entityType - The type of the entity (e.g., 'student', 'class').
 * @param {string|null} id - The ID of the entity to fetch initially.
 */
const useApi = (entityType, id = null) => {
  const [state, dispatch] = useReducer(apiReducer, initialState);
  const { trackVersion, getVersion, setConflict } = useVersionControl();

  const handleApiResponse = useCallback((response) => {
    if (response.conflict) {
      dispatch({ type: actionTypes.HANDLE_CONFLICT, payload: response.conflict });
      setConflict(entityType, response.conflict.id, response.conflict);
      return null;
    }
    if (response.data) {
      const responseData = response.data;
      // Track version for single entities or arrays of entities
      if (Array.isArray(responseData)) {
        responseData.forEach(item => item.id && item.version && trackVersion(entityType, item.id, item.version));
      } else if (responseData.id && responseData.version) {
        trackVersion(entityType, responseData.id, responseData.version);
      }
      return responseData;
    }
    return null;
  }, [entityType, setConflict, trackVersion]);

  const find = useCallback(async (entityId) => {
    log('Finding %s with id %s', entityType, entityId);
    dispatch({ type: actionTypes.FETCH_START });
    try {
      const response = await enhancedApi.find(entityType, entityId);
      const data = handleApiResponse(response);
      if (data) {
        dispatch({ type: actionTypes.FETCH_SUCCESS, payload: data });
      }
      return data;
    } catch (err) {
      log('Find failed: %o', err);
      dispatch({ type: actionTypes.FETCH_FAILURE, payload: err });
      return null;
    }
  }, [entityType, handleApiResponse]);

  const findAll = useCallback(async (params) => {
    log('Finding all %s with params %o', entityType, params);
    dispatch({ type: actionTypes.FETCH_START });
    try {
      const response = await enhancedApi.findAll(entityType, params);
      const data = handleApiResponse(response);
      if (data) {
        dispatch({ type: actionTypes.FETCH_SUCCESS, payload: data });
      }
      return data;
    } catch (err) {
      log('FindAll failed: %o', err);
      dispatch({ type: actionTypes.FETCH_FAILURE, payload: err });
      return null;
    }
  }, [entityType, handleApiResponse]);

  const create = useCallback(async (data) => {
    log('Creating %s with data %o', entityType, data);
    dispatch({ type: actionTypes.MUTATE_START });
    try {
      const response = await enhancedApi.create(entityType, data);
      const createdData = handleApiResponse(response);
      if (createdData) {
        dispatch({ type: actionTypes.MUTATE_SUCCESS, payload: createdData });
      }
      return createdData;
    } catch (err) {
      log('Create failed: %o', err);
      dispatch({ type: actionTypes.MUTATE_FAILURE, payload: err });
      return null;
    }
  }, [entityType, handleApiResponse]);

  const update = useCallback(async (entityId, data) => {
    log('Updating %s %s with data %o', entityType, entityId, data);
    dispatch({ type: actionTypes.MUTATE_START });
    const version = getVersion(entityType, entityId);
    if (!version) {
      const error = new Error('No version tracked for this entity. Cannot update.');
      log('Update failed: %o', error);
      dispatch({ type: actionTypes.MUTATE_FAILURE, payload: error });
      return null;
    }
    try {
      const response = await enhancedApi.update(entityType, entityId, data, version);
      const updatedData = handleApiResponse(response);
      if (updatedData) {
        dispatch({ type: actionTypes.MUTATE_SUCCESS, payload: updatedData });
      }
      return updatedData;
    } catch (err) {
      log('Update failed: %o', err);
      dispatch({ type: actionTypes.MUTATE_FAILURE, payload: err });
      return null;
    }
  }, [entityType, getVersion, handleApiResponse]);

  const remove = useCallback(async (entityId) => {
    log('Removing %s %s', entityType, entityId);
    dispatch({ type: actionTypes.MUTATE_START });
    const version = getVersion(entityType, entityId);
    if (!version) {
      const error = new Error('No version tracked for this entity. Cannot delete.');
      log('Remove failed: %o', error);
      dispatch({ type: actionTypes.MUTATE_FAILURE, payload: error });
      return null;
    }
    try {
      const response = await enhancedApi.remove(entityType, entityId, version);
      // On successful delete, the API returns 204 No Content, so response.data will be empty.
      // We check for the absence of conflict/error.
      if (!response.conflict && !response.error) {
        dispatch({ type: actionTypes.MUTATE_SUCCESS, payload: { id: entityId } });
        return { success: true, id: entityId };
      }
      return null;
    } catch (err) {
      log('Remove failed: %o', err);
      dispatch({ type: actionTypes.MUTATE_FAILURE, payload: err });
      return null;
    }
  }, [entityType, getVersion, handleApiResponse]);

  const clearError = useCallback(() => {
    dispatch({ type: actionTypes.CLEAR_ERROR });
  }, []);

  // Initial data fetch if an ID is provided
  useEffect(() => {
    if (id) {
      find(id);
    }
  }, [id, find]);

  return {
    ...state,
    find,
    findAll,
    create,
    update,
    remove,
    clearError,
  };
};

export default useApi;
