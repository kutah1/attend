import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { localImportStagingId, school_id, data_type, raw_data_json, created_by } = await req.json();

    if (!localImportStagingId || !school_id || !data_type || !raw_data_json || !created_by) {
      throw new Error('Missing required fields in request body for headteacher teacher import processing.');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' }, global: { headers: { 'x-supabase-role': 'service_role' } } }
    );

    const parsedData = JSON.parse(raw_data_json);

    let recordsProcessed = 0;
    let errorsEncountered = [];

    for (const row of parsedData) {
      try {
        if (!row.first_name || !row.last_name || !row.email || !row.teacher_code) {
          throw new Error('Missing required teacher fields (first_name, last_name, email, teacher_code).');
        }

        // Check if teacher already exists
        const { data: existingTeachers, error: checkTeacherError } = await supabaseAdmin
          .from('teachers_cloud')
          .select('id')
          .eq('school_id', school_id)
          .eq('teacher_code', row.teacher_code);

        if (checkTeacherError) {
          throw new Error(`Database error checking existing teacher: ${checkTeacherError.message}`);
        }

        if (existingTeachers && existingTeachers.length > 0) {
          console.warn(`Teacher with code ${row.teacher_code} already exists. Skipping.`);
          continue;
        }

        // Remove PII fields before inserting into teachers_cloud
        const { first_name, last_name, email, ...teacherCloudData } = row;

        const { error: insertError } = await supabaseAdmin
          .from('teachers_cloud')
          .insert({
            id: crypto.randomUUID(),
            school_id: school_id,
            teacher_code: teacherCloudData.teacher_code,
            role: teacherCloudData.role || 'teacher',
            approved: false, // Headteacher imports are now pending approval
            department: teacherCloudData.department || null,
            user_id: null, // User ID will be linked during actual user registration/onboarding
            is_deleted: false,
          });

        if (insertError) {
          throw new Error(`Failed to insert teacher ${row.teacher_code}: ${insertError.message}`);
        }
        recordsProcessed++;
      } catch (err) {
        errorsEncountered.push(`Teacher import error for row ${JSON.stringify(row)}: ${err.message}`);
      }
    }

    let newStatus = errorsEncountered.length > 0 ? 'processed_with_errors' : 'processed_successfully';

    return new Response(JSON.stringify({
      status: newStatus,
      recordsProcessed,
      errorsEncountered,
      message: errorsEncountered.length > 0 ? 'Import processed with errors.' : 'Import processed successfully.'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: errorsEncountered.length > 0 ? 202 : 200, // 202 Accepted for partial success
    });

  } catch (error) {
    console.error('Edge Function Error (catch block):', error.message);
    return new Response(JSON.stringify({ error: error.message, status: 'error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
