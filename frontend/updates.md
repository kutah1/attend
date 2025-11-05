[SyncService] Pulled 1 school records.
syncService.js:142 [SyncService] Pulled 1 usage counter records.
teacherSyncService.js:23 Syncing teacher data: {id: '0b114d14-792e-438e-90f1-21cc8c9445a1', school_id: '3a15c34b-5e3a-4680-be0f-945b1e48e5d7', teacher_code: 'TCH001', role: 'teacher', approved: false, …}
teacherSyncService.js:23 Syncing teacher data: {id: '28bce852-3acf-49f9-931d-136930f87189', school_id: '3a15c34b-5e3a-4680-be0f-945b1e48e5d7', teacher_code: 'TCH003', role: 'teacher', approved: false, …}
classSyncService.js:29 Synced 4 class records.
teacherSyncService.js:23 Syncing teacher data: {id: '68c8b9f2-5d5f-4450-894a-5ada205b0a3d', school_id: '3a15c34b-5e3a-4680-be0f-945b1e48e5d7', teacher_code: 'TCH002', role: 'teacher', approved: false, …}
teacherSyncService.js:23 Syncing teacher data: {id: 'f8e8084a-ac62-4fd4-a21d-02ba24b83225', school_id: '3a15c34b-5e3a-4680-be0f-945b1e48e5d7', teacher_code: 'TCH004', role: 'teacher', approved: false, …}

Syncing teacher data: 

take a look at updates.md it appears that the teachers, schools and classes tables in db.js  │
│   sync well with corresponding PII-free cloud tables in Plan0.md but there appears to be not   │
│   even 1 log or functioning sync for the students and attendance tables both local and in the  │      
│   cloud but first read GEMINI.md before looking into this