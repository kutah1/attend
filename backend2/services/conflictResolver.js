import { getDbConnection } from '../config/db.js';
import SupabaseService from './supabaseService.js';
import { v4 as uuidv4 } from 'uuid';
import AuditLog from '../models/AuditLog.js';

class ConflictResolver {
  /**
   * Resolve attendance conflicts using the latest-update-wins strategy
   * If timestamps are identical, use server version
   * @param {Object} attendanceData - The attendance record to check for conflicts
   * @returns {Object} The resolved attendance record or conflict details
   */
  static async resolveAttendanceConflict(attendanceData) {
    const db = await getDbConnection();
    
    try {
      // Check if there's an existing record locally
      const localRecord = await db.get(
        'SELECT * FROM attendance WHERE student_code = ? AND date = ? AND school_id = ?',
        [attendanceData.student_code, attendanceData.date, attendanceData.school_id]
      );
      
      if (!localRecord) {
        // No conflict if no existing record
        return { conflict: false, record: attendanceData };
      }
      
      // Conflict resolution logic based on conflict_version and server_updated_at
      const localConflictVersion = localRecord.conflict_version || 0;
      const incomingConflictVersion = attendanceData.conflict_version || 0;

      const localServerUpdatedAt = new Date(localRecord.server_updated_at || 0);
      const incomingServerUpdatedAt = new Date(attendanceData.server_updated_at || 0);

      let localWins = false;

      if (localConflictVersion > incomingConflictVersion) {
        localWins = true;
      } else if (localConflictVersion === incomingConflictVersion) {
        if (localServerUpdatedAt > incomingServerUpdatedAt) {
          localWins = true;
        }
      }

      if (localWins) {
        // Local record is more recent or has higher version, return conflict
        return {
          conflict: true,
          current: {
            status: localRecord.status,
            local_updated_at: localRecord.local_updated_at,
            server_updated_at: localRecord.server_updated_at,
            conflict_version: localRecord.conflict_version
          }
        };
      } else {
        // Incoming record is more recent or has higher version, or equal, so incoming wins
        // Log the change in audit log
        await AuditLog.log({
          school_id: attendanceData.school_id,
          actor: attendanceData.teacher_code,
          action: 'RESOLVE_ATTENDANCE_CONFLICT',
          details: JSON.stringify({
            old_status: localRecord.status,
            new_status: attendanceData.status,
            student_code: attendanceData.student_code,
            date: attendanceData.date,
            resolution: 'latest_version_or_server_wins'
          })
        });
        return { conflict: false, record: attendanceData };
      }
    } catch (error) {
      console.error('Error resolving attendance conflict:', error);
      throw error;
    } finally {
      await db.close();
    }
  }
  
  /**
   * Check for conflicts between local and cloud data, and sync to cloud
   * @param {String} entityType - Type of entity (school, class, teacher, student, attendance)
   * @param {Object} entityData - The entity data to check for conflicts
   * @returns {Object} The sync result
   */
  static async syncToCloud(entityType, entityData) {
    try {
      let syncResult;
      
      switch (entityType) {
        case 'school':
          syncResult = await SupabaseService.syncSchool(entityData);
          break;
        case 'class':
          syncResult = await SupabaseService.syncClass(entityData);
          break;
        case 'teacher':
          syncResult = await SupabaseService.syncTeacher(entityData);
          break;
        case 'student':
          syncResult = await SupabaseService.syncStudent(entityData);
          break;
        case 'attendance':
          // For attendance, resolve conflicts first
          const resolution = await this.resolveAttendanceConflict(entityData);
          
          if (resolution.conflict) {
            return { success: false, conflict: true, current: resolution.current };
          }
          
          syncResult = await SupabaseService.syncAttendance(resolution.record);
          
          // If there's a conflict from Supabase side, return it
          if (syncResult.conflict) {
            return { success: false, conflict: true, current: syncResult.current };
          }
          
          break;
        case 'audit_log':
          syncResult = await SupabaseService.syncAuditLog(entityData);
          break;
        case 'gamification_leaderboard':
          syncResult = await SupabaseService.syncGamificationLeaderboard(entityData);
          break;
        case 'gamification_chart':
          syncResult = await SupabaseService.syncGamificationChart(entityData);
          break;
        default:
          throw new Error(`Unknown entity type: ${entityType}`);
      }
      
      return { success: true, data: syncResult };
    } catch (error) {
      console.error(`Error syncing ${entityType} to cloud:`, error);
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Sync data from cloud to local, handling conflicts
   * @returns {Object} The sync result with any conflicts
   */
  static async syncFromCloud() {
    try {
      const syncResult = await SupabaseService.syncFromSupabase();
      
      return syncResult;
    } catch (error) {
      console.error('Error syncing from cloud:', error);
      return { success: false, error: error.message };
    }
  }
}

export default ConflictResolver;