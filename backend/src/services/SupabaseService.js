const { createClient } = require('@supabase/supabase-js');
const config = require('../config');
const debug = require('debug')('attendance:supabase-service');

class SupabaseError extends Error {
    constructor(message, details = {}) {
        super(message);
        this.name = 'SupabaseError';
        this.details = details;
    }
}

/**
 * Supabase client wrapper with robust error handling and clear context separation.
 * Handles both service role (admin) and user (RLS-enforced) operations.
 */
class SupabaseService {
  constructor() {
    if (!config.supabase.url || !config.supabase.serviceRoleKey || !config.supabase.anonKey) {
        throw new SupabaseError('Supabase URL and keys are not configured.');
    }

    // Service role client for admin operations (bypasses RLS)
    this.adminClient = createClient(
      config.supabase.url,
      config.supabase.serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );
    debug('Supabase admin client initialized.');
  }

  /**
   * Creates a new Supabase client for a specific user, enforcing RLS.
   * @param {string} accessToken - The user's JWT access token.
   * @returns {import('@supabase/supabase-js').SupabaseClient}
   */
  getClientForUser(accessToken) {
    if (!accessToken) {
      throw new SupabaseError('Access token is required to create a user-specific client.');
    }
    return createClient(
      config.supabase.url,
      config.supabase.anonKey,
      {
        global: {
          headers: {
            Authorization: `Bearer ${accessToken}`
          }
        }
      }
    );
  }

  /**
   * Get the admin client for operations that need to bypass RLS.
   * @returns {import('@supabase/supabase-js').SupabaseClient}
   */
  getAdminClient() {
    return this.adminClient;
  }

  /**
   * A generic wrapper for handling Supabase query errors.
   * @param {Promise} query - The Supabase query promise.
   * @param {string} context - A description of the operation for error logging.
   * @returns {Promise<any>}
   * @private
   */
  async _handleQuery(query, context) {
    const { data, error } = await query;
    if (error) {
      debug(`Supabase error in ${context}:`, error);
      throw new SupabaseError(`Failed to ${context}: ${error.message}`, { code: error.code, details: error.details });
    }
    return data;
  }

  /**
   * Create a new school (admin operation).
   */
  async createSchool(schoolData) {
    const query = this.adminClient
      .from('schools')
      .insert([{
        school_name: schoolData.name,
        region: schoolData.region,
        is_legit_customer: schoolData.isPaid || false,
        trial_expires_at: schoolData.trialExpiresAt || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
      }])
      .select()
      .single();
    return this._handleQuery(query, 'create school');
  }

  /**
   * Update school status (admin operation).
   */
  async updateSchoolStatus(schoolId, updates) {
    const query = this.adminClient
      .from('schools')
      .update(updates)
      .eq('school_id', schoolId)
      .select()
      .single();
    return this._handleQuery(query, `update school ${schoolId}`);
  }

  /**
   * Upsert students for a given user session (RLS enforced).
   */
  async upsertStudents(accessToken, students) {
    const userClient = this.getClientForUser(accessToken);
    const query = userClient
      .from('students_cloud')
      .upsert(students, { onConflict: 'school_id,student_token' })
      .select();
    return this._handleQuery(query, 'upsert students');
  }

  /**
   * Insert attendance records for a given user session (RLS enforced).
   */
  async insertAttendanceRecords(accessToken, attendanceRecords) {
    const userClient = this.getClientForUser(accessToken);
    const query = userClient
      .from('attendance_cloud')
      .insert(attendanceRecords)
      .select();
    return this._handleQuery(query, 'insert attendance records');
  }

  /**
   * Get usage statistics for a specific school (admin operation).
   */
  async getSchoolUsage(schoolId) {
    const query = this.adminClient
      .from('school_usage_summary')
      .select('*')
      .eq('school_id', schoolId)
      .single();
    return this._handleQuery(query, `get usage for school ${schoolId}`);
  }

  /**
   * Create an admin user for a school (service role operation).
   */
  async createAdminUser(email, password, schoolId, metadata = {}) {
    const { data, error } = await this.adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { 
        school_id: schoolId,
        role: 'admin',
        ...metadata
      }
    });
    
    if (error) {
      debug('Error creating admin user:', error);
      throw new SupabaseError(`Error creating admin user: ${error.message}`, { code: error.code });
    }
    
    return data;
  }

  /**
   * Update a user's metadata (service role operation).
   */
  async updateUserMetadata(userId, metadata) {
    const { data, error } = await this.adminClient.auth.admin.updateUserById(
      userId,
      { app_metadata: metadata }
    );
    
    if (error) {
      debug(`Error updating metadata for user ${userId}:`, error);
      throw new SupabaseError(`Error updating user metadata: ${error.message}`, { code: error.code });
    }
    
    return data;
  }
}

module.exports = SupabaseService;
