const { createClient } = require('@supabase/supabase-js');
const config = require('../config');

/**
 * Supabase client wrapper with authentication helpers
 * Handles both service role and user authentication contexts
 */
class SupabaseService {
  constructor() {
    // Service role client for admin operations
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

    // Anon client for user operations
    this.anonClient = createClient(
      config.supabase.url,
      config.supabase.anonKey
    );
    
    this.currentUserClient = null;
  }

  /**
   * Set user session for RLS-enabled operations
   */
  setUserSession(accessToken) {
    if (!accessToken) {
      throw new Error('Access token is required for user operations');
    }

    this.currentUserClient = createClient(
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
   * Get client for user operations (with RLS)
   */
  getUserClient() {
    if (!this.currentUserClient) {
      throw new Error('No user session set. Call setUserSession() first.');
    }
    return this.currentUserClient;
  }

  /**
   * Get admin client (bypasses RLS)
   */
  getAdminClient() {
    return this.adminClient;
  }

  /**
   * Extract school_id from JWT token
   */
  async getSchoolIdFromToken(accessToken) {
    try {
      const payload = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64').toString());
      return payload.app_metadata?.school_id || null;
    } catch (error) {
      console.error('Error extracting school_id from token:', error.message);
      return null;
    }
  }

  /**
   * Verify school has access (admin operation)
   */
  async verifySchoolAccess(schoolId) {
    const { data, error } = await this.adminClient
      .rpc('school_has_access', { school_uuid: schoolId });
    
    if (error) {
      throw new Error(`Error checking school access: ${error.message}`);
    }
    
    return data;
  }

  /**
   * Get school information
   */
  async getSchool(schoolId) {
    const { data, error } = await this.adminClient
      .from('schools')
      .select('*')
      .eq('school_id', schoolId)
      .single();
    
    if (error) {
      throw new Error(`Error fetching school: ${error.message}`);
    }
    
    return data;
  }

  /**
   * Create new school (admin operation)
   */
  async createSchool(schoolData) {
    const { data, error } = await this.adminClient
      .from('schools')
      .insert([{
        school_name: schoolData.name,
        region: schoolData.region,
        is_legit_customer: schoolData.isPaid || false,
        trial_expires_at: schoolData.trialExpiresAt || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
      }])
      .select()
      .single();
    
    if (error) {
      throw new Error(`Error creating school: ${error.message}`);
    }
    
    return data;
  }

  /**
   * Update school status (admin operation)
   */
  async updateSchoolStatus(schoolId, updates) {
    const { data, error } = await this.adminClient
      .from('schools')
      .update(updates)
      .eq('school_id', schoolId)
      .select()
      .single();
    
    if (error) {
      throw new Error(`Error updating school: ${error.message}`);
    }
    
    return data;
  }

  /**
   * Upsert students (user operation with RLS)
   */
  async upsertStudents(students) {
    const userClient = this.getUserClient();
    
    const { data, error } = await userClient
      .from('students_cloud')
      .upsert(students, {
        onConflict: 'school_id,student_token',
        ignoreDuplicates: false
      })
      .select();
    
    if (error) {
      throw new Error(`Error upserting students: ${error.message}`);
    }
    
    return data;
  }

  /**
   * Insert attendance records (user operation with RLS)
   */
  async insertAttendanceRecords(attendanceRecords) {
    const userClient = this.getUserClient();
    
    const { data, error } = await userClient
      .from('attendance_cloud')
      .insert(attendanceRecords)
      .select();
    
    if (error) {
      throw new Error(`Error inserting attendance: ${error.message}`);
    }
    
    return data;
  }

  /**
   * Get usage statistics for a school
   */
  async getSchoolUsage(schoolId) {
    const { data, error } = await this.adminClient
      .from('school_usage_summary')
      .select('*')
      .eq('school_id', schoolId)
      .single();
    
    if (error) {
      throw new Error(`Error fetching school usage: ${error.message}`);
    }
    
    return data;
  }

  /**
   * Get all schools with usage stats (admin operation)
   */
  async getAllSchoolsUsage() {
    const { data, error } = await this.adminClient
      .from('school_usage_summary')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) {
      throw new Error(`Error fetching schools usage: ${error.message}`);
    }
    
    return data;
  }

  /**
   * Test connection and RLS enforcement
   */
  async testConnection(accessToken = null) {
    try {
      // Test admin connection
      const { data: adminTest, error: adminError } = await this.adminClient
        .from('schools')
        .select('count')
        .limit(1);
      
      if (adminError) {
        throw new Error(`Admin connection failed: ${adminError.message}`);
      }

      const result = {
        admin: { status: 'connected', count: adminTest?.length || 0 },
        user: { status: 'not_tested' }
      };

      // Test user connection if token provided
      if (accessToken) {
        this.setUserSession(accessToken);
        const userClient = this.getUserClient();
        
        const { data: userTest, error: userError } = await userClient
          .from('students_cloud')
          .select('count')
          .limit(1);
        
        if (userError) {
          result.user = { status: 'error', error: userError.message };
        } else {
          result.user = { status: 'connected', count: userTest?.length || 0 };
        }
      }

      return result;
    } catch (error) {
      throw new Error(`Connection test failed: ${error.message}`);
    }
  }

  /**
   * Create admin user (service role operation)
   */
  async createAdminUser(email, password, schoolId) {
    const { data, error } = await this.adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { 
        school_id: schoolId,
        role: 'admin'
      }
    });
    
    if (error) {
      throw new Error(`Error creating admin user: ${error.message}`);
    }
    
    return data;
  }

  /**
   * Update user metadata
   */
  async updateUserMetadata(userId, metadata) {
    const { data, error } = await this.adminClient.auth.admin.updateUserById(
      userId,
      { app_metadata: metadata }
    );
    
    if (error) {
      throw new Error(`Error updating user metadata: ${error.message}`);
    }
    
    return data;
  }
}

module.exports = SupabaseService;
