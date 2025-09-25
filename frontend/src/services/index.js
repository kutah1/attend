/**
 * Index file for all service exports
 */

import apiClient from './apiClient';
import authService from './auth';
import schoolService from './schoolService';
import classService from './classService';
import teacherService from './teacherService';
import studentService from './studentService';
import attendanceService from './attendanceService';
import syncService from './syncService';

export {
  apiClient,
  authService,
  schoolService,
  classService,
  teacherService,
  studentService,
  attendanceService,
  syncService
};