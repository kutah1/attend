/**
 * Local Service Index
 * 
 * Exports all local services for offline-first functionality
 */

import dbService, { STORES } from './dbService';
import localAttendanceService from './localAttendanceService';
import localStudentService from './localStudentService';
import localClassService from './localClassService';

export {
  dbService,
  STORES,
  localAttendanceService,
  localStudentService,
  localClassService
};