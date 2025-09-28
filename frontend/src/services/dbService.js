/**
 * IndexedDB Database Service
 * 
 * Provides methods for working with local IndexedDB storage
 * Supports offline-first approach where data is stored locally
 * and synced to server when connection is available
 */

// Database constants
const DB_NAME = 'attendance_db';
const DB_VERSION = 2;

// Define store names (tables)
const STORES = {
  SCHOOLS: 'schools',
  CLASSES: 'classes',
  STUDENTS: 'students',
  TEACHERS: 'teachers',
  ATTENDANCE: 'attendance',
  AUDIT_LOGS: 'audit_logs',
  SYNC_QUEUE: 'sync_queue',
  GAMIFICATION_CHARTS: 'gamification_charts',
  ACHIEVEMENTS: 'achievements'
};

/**
 * Open the IndexedDB database
 * @returns {Promise<IDBDatabase>} Database instance
 */
const openDatabase = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('Error opening IndexedDB:', event.target.error);
      reject(event.target.error);
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // Create object stores (tables) if they don't exist
      if (!db.objectStoreNames.contains(STORES.SCHOOLS)) {
        const schoolsStore = db.createObjectStore(STORES.SCHOOLS, { keyPath: 'id' });
        schoolsStore.createIndex('name', 'name', { unique: false });
        schoolsStore.createIndex('synced', 'synced', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.CLASSES)) {
        const classesStore = db.createObjectStore(STORES.CLASSES, { keyPath: 'id' });
        classesStore.createIndex('school_id', 'school_id', { unique: false });
        classesStore.createIndex('name', 'name', { unique: false });
        classesStore.createIndex('synced', 'synced', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.STUDENTS)) {
        const studentsStore = db.createObjectStore(STORES.STUDENTS, { keyPath: 'id' });
        studentsStore.createIndex('class_id', 'class_id', { unique: false });
        studentsStore.createIndex('school_id', 'school_id', { unique: false });
        studentsStore.createIndex('student_code', 'student_code', { unique: true });
        studentsStore.createIndex('synced', 'synced', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.TEACHERS)) {
        const teachersStore = db.createObjectStore(STORES.TEACHERS, { keyPath: 'id' });
        teachersStore.createIndex('school_id', 'school_id', { unique: false });
        teachersStore.createIndex('teacher_code', 'teacher_code', { unique: true });
        teachersStore.createIndex('email', 'email', { unique: true });
        teachersStore.createIndex('synced', 'synced', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.ATTENDANCE)) {
        const attendanceStore = db.createObjectStore(STORES.ATTENDANCE, { keyPath: 'id', autoIncrement: true });
        attendanceStore.createIndex('student_code', 'student_code', { unique: false });
        attendanceStore.createIndex('date', 'date', { unique: false });
        attendanceStore.createIndex('class_id', 'class_id', { unique: false });
        attendanceStore.createIndex('school_id', 'school_id', { unique: false });
        attendanceStore.createIndex('composite', ['student_code', 'date'], { unique: false });
        attendanceStore.createIndex('synced', 'synced', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.AUDIT_LOGS)) {
        const auditStore = db.createObjectStore(STORES.AUDIT_LOGS, { keyPath: 'id', autoIncrement: true });
        auditStore.createIndex('timestamp', 'timestamp', { unique: false });
        auditStore.createIndex('synced', 'synced', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
        const syncQueueStore = db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: 'id', autoIncrement: true });
        syncQueueStore.createIndex('entity', 'entity', { unique: false });
        syncQueueStore.createIndex('operation', 'operation', { unique: false });
        syncQueueStore.createIndex('timestamp', 'timestamp', { unique: false });
        syncQueueStore.createIndex('attempts', 'attempts', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.GAMIFICATION_CHARTS)) {
        const gamificationChartsStore = db.createObjectStore(STORES.GAMIFICATION_CHARTS, { keyPath: 'id' });
        gamificationChartsStore.createIndex('class_id', 'class_id', { unique: false });
        gamificationChartsStore.createIndex('period', 'period', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.ACHIEVEMENTS)) {
        const achievementsStore = db.createObjectStore(STORES.ACHIEVEMENTS, { keyPath: 'id' });
        achievementsStore.createIndex('school_id', 'school_id', { unique: false });
      }
    };
  });
};

/**
 * Generic methods for CRUD operations on any store
 */
const dbService = {
  /**
   * Get all items from a store
   * @param {string} storeName - Name of the store
   * @returns {Promise<Array>} Array of items
   */
  getAll: async (storeName) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.getAll();

        request.onsuccess = () => {
          resolve(request.result);
        };

        request.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error getting all items from ${storeName}:`, error);
      throw error;
    }
  },

  /**
   * Get item by ID from a store
   * @param {string} storeName - Name of the store
   * @param {string|number} id - Item ID
   * @returns {Promise<Object|undefined>} Item or undefined if not found
   */
  getById: async (storeName, id) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.get(id);

        request.onsuccess = () => {
          resolve(request.result);
        };

        request.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error getting item with ID ${id} from ${storeName}:`, error);
      throw error;
    }
  },

  /**
   * Add an item to a store
   * @param {string} storeName - Name of the store
   * @param {Object} item - Item to add
   * @param {boolean} addToSyncQueue - Whether to add to sync queue
   * @returns {Promise<string|number>} Added item ID
   */
  add: async (storeName, item, addToSyncQueue = true) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName, STORES.SYNC_QUEUE], 'readwrite');
        const store = transaction.objectStore(storeName);
        
        // Mark as not synced
        const itemToAdd = { 
          ...item, 
          synced: false, 
          local_updated_at: new Date().toISOString() 
        };
        
        const request = store.add(itemToAdd);

        request.onsuccess = async (event) => {
          const id = event.target.result;
          
          // Add to sync queue
          if (addToSyncQueue) {
            const syncQueueStore = transaction.objectStore(STORES.SYNC_QUEUE);
            await syncQueueStore.add({
              entity: storeName,
              operation: 'create',
              entity_id: id,
              data: itemToAdd,
              timestamp: new Date().toISOString(),
              attempts: 0
            });
          }
          
          resolve(id);
        };

        request.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error adding item to ${storeName}:`, error);
      throw error;
    }
  },

  /**
   * Put (update or insert) an item in a store
   * @param {string} storeName - Name of the store
   * @param {Object} item - Item to put
   * @param {boolean} addToSyncQueue - Whether to add to sync queue
   * @returns {Promise<string|number>} Added item ID
   */
  put: async (storeName, item, addToSyncQueue = true) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName, STORES.SYNC_QUEUE], 'readwrite');
        const store = transaction.objectStore(storeName);
        
        // Mark as not synced
        const itemToPut = { 
          ...item, 
          synced: false, 
          local_updated_at: new Date().toISOString() 
        };
        
        const request = store.put(itemToPut);

        request.onsuccess = async () => {
          // Add to sync queue
          if (addToSyncQueue) {
            const syncQueueStore = transaction.objectStore(STORES.SYNC_QUEUE);
            await syncQueueStore.add({
              entity: storeName,
              operation: 'update',
              entity_id: item.id,
              data: itemToPut,
              timestamp: new Date().toISOString(),
              attempts: 0
            });
          }
          
          resolve(item.id);
        };

        request.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error putting item in ${storeName}:`, error);
      throw error;
    }
  },

  /**
   * Delete an item from a store
   * @param {string} storeName - Name of the store
   * @param {string|number} id - Item ID to delete
   * @param {boolean} addToSyncQueue - Whether to add to sync queue
   * @returns {Promise<void>}
   */
  delete: async (storeName, id, addToSyncQueue = true) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName, STORES.SYNC_QUEUE], 'readwrite');
        const store = transaction.objectStore(storeName);
        
        // First get the item to delete
        const getRequest = store.get(id);
        
        getRequest.onsuccess = async () => {
          const item = getRequest.result;
          
          // Delete the item
          const deleteRequest = store.delete(id);
          
          deleteRequest.onsuccess = async () => {
            // Add to sync queue
            if (addToSyncQueue && item) {
              const syncQueueStore = transaction.objectStore(STORES.SYNC_QUEUE);
              await syncQueueStore.add({
                entity: storeName,
                operation: 'delete',
                entity_id: id,
                data: item,
                timestamp: new Date().toISOString(),
                attempts: 0
              });
            }
            
            resolve();
          };
          
          deleteRequest.onerror = (event) => {
            reject(event.target.error);
          };
        };
        
        getRequest.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error deleting item with ID ${id} from ${storeName}:`, error);
      throw error;
    }
  },

  /**
   * Query items by index
   * @param {string} storeName - Name of the store
   * @param {string} indexName - Name of the index
   * @param {any} indexValue - Value to search for
   * @returns {Promise<Array>} Array of matching items
   */
  queryByIndex: async (storeName, indexName, indexValue) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const index = store.index(indexName);
        const request = index.getAll(indexValue);

        request.onsuccess = () => {
          resolve(request.result);
        };

        request.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error querying ${storeName} by index ${indexName}:`, error);
      throw error;
    }
  },

  /**
   * Mark an item as synced
   * @param {string} storeName - Name of the store
   * @param {string|number} id - Item ID
   * @returns {Promise<void>}
   */
  markAsSynced: async (storeName, id) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        
        // First get the item
        const getRequest = store.get(id);
        
        getRequest.onsuccess = () => {
          const item = getRequest.result;
          if (!item) {
            reject(new Error(`Item with ID ${id} not found in ${storeName}`));
            return;
          }
          
          // Update synced status
          item.synced = true;
          const putRequest = store.put(item);
          
          putRequest.onsuccess = () => {
            resolve();
          };
          
          putRequest.onerror = (event) => {
            reject(event.target.error);
          };
        };
        
        getRequest.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error marking item as synced in ${storeName}:`, error);
      throw error;
    }
  },

  /**
   * Get items that need to be synced
   * @param {string} storeName - Name of the store
   * @returns {Promise<Array>} Array of unsynced items
   */
  getUnsynced: async (storeName) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const index = store.index('synced');
        const request = index.getAll(false);

        request.onsuccess = () => {
          resolve(request.result);
        };

        request.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error getting unsynced items from ${storeName}:`, error);
      throw error;
    }
  },

  /**
   * Get all sync queue items
   * @returns {Promise<Array>} Array of sync queue items
   */
  getSyncQueue: async () => {
    try {
      return await dbService.getAll(STORES.SYNC_QUEUE);
    } catch (error) {
      console.error('Error getting sync queue:', error);
      throw error;
    }
  },

  /**
   * Remove item from sync queue
   * @param {number} id - Sync queue item ID
   * @returns {Promise<void>}
   */
  removeFromSyncQueue: async (id) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORES.SYNC_QUEUE, 'readwrite');
        const store = transaction.objectStore(STORES.SYNC_QUEUE);
        const request = store.delete(id);

        request.onsuccess = () => {
          resolve();
        };

        request.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error removing item from sync queue:`, error);
      throw error;
    }
  },

  /**
   * Update sync queue item attempts
   * @param {number} id - Sync queue item ID
   * @param {number} attempts - New attempts count
   * @returns {Promise<void>}
   */
  updateSyncQueueAttempts: async (id, attempts) => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORES.SYNC_QUEUE, 'readwrite');
        const store = transaction.objectStore(STORES.SYNC_QUEUE);
        
        // First get the item
        const getRequest = store.get(id);
        
        getRequest.onsuccess = () => {
          const item = getRequest.result;
          if (!item) {
            reject(new Error(`Sync queue item with ID ${id} not found`));
            return;
          }
          
          // Update attempts
          item.attempts = attempts;
          item.last_attempt = new Date().toISOString();
          
          const putRequest = store.put(item);
          
          putRequest.onsuccess = () => {
            resolve();
          };
          
          putRequest.onerror = (event) => {
            reject(event.target.error);
          };
        };
        
        getRequest.onerror = (event) => {
          reject(event.target.error);
        };

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error(`Error updating sync queue item attempts:`, error);
      throw error;
    }
  },

  /**
   * Clear all data in the database
   * @returns {Promise<void>}
   */
  clearDatabase: async () => {
    try {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const storeNames = Array.from(db.objectStoreNames);
        const transaction = db.transaction(storeNames, 'readwrite');
        
        let completed = 0;
        
        storeNames.forEach(storeName => {
          const store = transaction.objectStore(storeName);
          const request = store.clear();
          
          request.onsuccess = () => {
            completed++;
            if (completed === storeNames.length) {
              resolve();
            }
          };
          
          request.onerror = (event) => {
            reject(event.target.error);
          };
        });

        transaction.oncomplete = () => {
          db.close();
        };
      });
    } catch (error) {
      console.error('Error clearing database:', error);
      throw error;
    }
  }
};

// Export constants and service
export { STORES };
export default dbService;