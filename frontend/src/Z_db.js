// src/Z_db.js
// ---------------------------------------------
// Zustand + Dexie reactive data store
// ---------------------------------------------
//
// Purpose:
// - Dexie (IndexedDB) is the true data store (persistent).
// - Zustand acts as an in-memory reactive mirror for your React components.
// - Dexie.liveQuery keeps Zustand automatically in sync with IndexedDB.
// ---------------------------------------------

import { create } from 'zustand';
import { liveQuery } from 'dexie';
import { db } from './db'; // your Dexie instance

// ---------------------------------------------
// 🔧 Utility functions
// ---------------------------------------------

// Convert snake_case table names to camelCase (for naming consistency)
const toCamelCase = (name) => name.replace(/_([a-z])/g, (g) => g[1].toUpperCase());

// Capitalize the first letter of a string (for dynamic function names)
const capitalize = (str) => str.charAt(0).toUpperCase() + str.slice(1);

// ---------------------------------------------
// 🧩 Helper: Create a Zustand slice for a Dexie table
// ---------------------------------------------
//
// Each slice contains:
// - The table’s data array
// - Loading and error states
// - A function to subscribe to Dexie live updates
//
const createTableSlice = (set, get, tableName) => {
  const camelCaseTableName = toCamelCase(tableName);
  const subscriptionName = `subscribeTo${capitalize(camelCaseTableName)}`;

  return {
    // Store the table’s data
    [tableName]: [],

    // Track loading and error states for that table
    [`${tableName}Loading`]: true,
    [`${tableName}Error`]: null,

    // Dynamically create a subscription function, e.g. subscribeToSchools()
    [subscriptionName]: () => {
      // Safety: ensure the Dexie table exists
      if (!db[tableName]) {
        console.warn(`⚠️ Dexie table '${tableName}' not found`);
        return { unsubscribe: () => {} };
      }

      // Use Dexie liveQuery to reactively watch table changes
      const observable = liveQuery(() => db[tableName].toArray());

      // Subscribe to live updates and update Zustand state
      const subscription = observable.subscribe({
        next: (data) => {
          set({
            [tableName]: data,
            [`${tableName}Loading`]: false,
            [`${tableName}Error`]: null,
          });
        },
        error: (error) => {
          set({
            [`${tableName}Error`]: error,
            [`${tableName}Loading`]: false,
          });
          console.error(`❌ LiveQuery error in table '${tableName}':`, error);
        },
      });

      // Return the subscription so it can be unsubscribed later
      return subscription;
    },
  };
};

// ---------------------------------------------
// 🗄️ Zustand store: useZustandDb
// ---------------------------------------------
//
// This store mirrors Dexie tables reactively in memory.
// Dexie handles persistence — no need for Zustand persist().
//
const useZustandDb = create((set, get) => ({
  // Core data tables
  ...createTableSlice(set, get, 'schools'),
  ...createTableSlice(set, get, 'classes'),

  // PII tables
  ...createTableSlice(set, get, 'teachers_local'),
  ...createTableSlice(set, get, 'students_local'),

  // Attendance tracking
  ...createTableSlice(set, get, 'attendance'),
  ...createTableSlice(set, get, 'attendance_queue_local'),

  // Document management
  ...createTableSlice(set, get, 'documents_local'),
  ...createTableSlice(set, get, 'document_links_local'),

  // Sync and audit
  ...createTableSlice(set, get, 'audit_logs_local'),
  ...createTableSlice(set, get, 'sync_queue'),
  ...createTableSlice(set, get, 'sync_meta'),

  // CSV/Data Import
  ...createTableSlice(set, get, 'import_staging_local'),

  // ---------------------------------------------
  // 🧭 subscribeToAll()
  // ---------------------------------------------
  // Subscribes to *all* tables at once.
  // Returns an unsubscribe function to clean up later.
  //
  subscribeToAll: () => {
    const subscriptions = [
      get().subscribeToSchools(),
      get().subscribeToClasses(),
      get().subscribeToTeachersLocal(),
      get().subscribeToStudentsLocal(),
      get().subscribeToAttendance(),
      get().subscribeToAttendanceQueueLocal(),
      get().subscribeToDocumentsLocal(),
      get().subscribeToDocumentLinksLocal(),
      get().subscribeToAuditLogsLocal(),
      get().subscribeToSyncQueue(),
      get().subscribeToSyncMeta(),
      get().subscribeToImportStagingLocal(),
    ];

    // Return a cleanup function that unsubscribes from all live queries
    return () => subscriptions.forEach((sub) => sub.unsubscribe());
  },
}));

export default useZustandDb;
