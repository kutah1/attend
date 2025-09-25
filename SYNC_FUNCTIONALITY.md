# Sync Functionality Implementation

This document details the implementation of the sync functionality in the Attendance Management System.

## Architecture Overview

The sync functionality uses a robust offline-first approach that:

1. Saves changes locally in IndexedDB when offline
2. Automatically synchronizes with the cloud when the connection is restored
3. Provides real-time status indicators to the user
4. Handles conflicts between local and cloud data

## Components and Services

### Frontend Components

1. **SyncStatusIndicator**
   - Visual indicator showing sync status (online/offline, pending changes)
   - Manual sync trigger button
   - Last sync time display
   - Located in `frontend/src/components/ui/SyncStatusIndicator.jsx`

2. **SyncQueueMonitor**
   - Admin-only component for monitoring the sync queue
   - Displays pending sync operations with details
   - Allows for clearing/debugging the sync queue
   - Located in `frontend/src/components/ui/SyncQueueMonitor.jsx`

### Frontend Services

1. **syncWorker.js**
   - Background sync worker that runs periodically
   - Handles queueing and processing of sync operations
   - Manages online/offline state changes
   - Implements sync with exponential backoff for retries
   - Dispatches sync status updates to the UI

2. **syncService.js**
   - API client wrapper for sync-related endpoints
   - Methods for pushing/pulling changes to/from cloud
   - Individual item sync functionality via `pushItemToCloud`
   - Sync status checking via API

3. **dbService.js**
   - IndexedDB interface for local storage
   - Sync queue management functions
   - Adds items to sync queue when local changes are made
   - Marks items as synced when successfully processed

4. **useSyncStatus.js**
   - React hook for accessing sync state in components
   - Provides methods for manual sync triggering
   - Real-time updates when sync status changes

### Backend Services

1. **SupabaseService.js**
   - Handles sync operations with Supabase cloud storage
   - Maps entity types to appropriate sync methods
   - Implements `syncItem` for individual item sync
   - Sanitizes data for cloud storage (removes PII)

2. **ConflictResolver.js**
   - Resolves conflicts between local and cloud data
   - Implements "last update wins" conflict resolution strategy
   - Preserves audit trail of changes and conflicts

## API Endpoints

1. **GET /sync/status**
   - Returns the current sync status
   - Includes cloud availability and pending changes count

2. **POST /sync/push**
   - Pushes all local changes to the cloud
   - Returns detailed results of the sync operation

3. **POST /sync/pull**
   - Pulls all cloud changes to local database
   - Handles conflict resolution

4. **POST /sync/push/item**
   - Pushes a specific item to the cloud
   - Accepts entity type, operation, and data
   - Used for individual item synchronization

## Sync Flow

1. When changes are made locally:
   - The item is marked as `synced: false`
   - The item is added to the sync queue
   - The sync status is updated to show pending changes

2. Synchronization is triggered:
   - Automatically when online and pending changes exist
   - Periodically based on sync interval
   - Manually when user clicks "Sync Now"
   - When device comes back online after being offline

3. For each item in the sync queue:
   - The appropriate operation handler is called (create/update/delete)
   - The item is sent to the backend using `pushItemToCloud`
   - Upon success, the item is removed from the queue
   - Upon failure, retry attempts are incremented

4. After pushing local changes:
   - The system pulls any cloud changes
   - Conflicts are resolved based on timestamp
   - The sync status is updated
   - The user is notified of the sync result

## Error Handling

1. **Network Errors**
   - Changes remain in the sync queue
   - Automatic retry with exponential backoff
   - Visual indication of pending changes
   - Manual sync option for immediate retry

2. **Server Errors**
   - Error details are logged
   - User is notified with appropriate error messages
   - Items remain in queue for retry (up to max attempts)

3. **Conflict Resolution**
   - Newer timestamp wins by default
   - Audit logs track all changes and resolutions
   - Detailed conflict information is available in logs

## Testing Sync Functionality

To test the sync functionality:

1. Make changes while online - they should sync immediately
2. Disconnect from the internet and make changes - they should be saved locally
3. Reconnect to the internet - changes should automatically sync
4. Use the "Sync Now" button to manually trigger synchronization
5. Check the sync status indicator for the current sync state

## Performance Considerations

1. Sync operations are batched for efficiency
2. Entity types are synced in a specific order to maintain data integrity
3. The sync worker uses a separate processing queue to avoid blocking the UI
4. Background sync runs at appropriate intervals to balance freshness and resource usage