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
      throw new Error('Missing required fields in request body for local import processing.');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' }, global: { headers: { 'x-supabase-role': 'service_role' } } }
    );

    // 2. Determine the role of the user who created the import
    const { data: teacherProfiles, error: teacherError } = await supabaseAdmin
      .from('teachers_cloud')
      .select('role')
      .eq('teacher_code', created_by)
      .eq('school_id', school_id);

    if (teacherError) {
      throw new Error(`Database error determining role for created_by: ${created_by}. Error: ${teacherError.message}`);
    }

    if (!teacherProfiles || teacherProfiles.length === 0) {
      throw new Error(`No teacher profile found for created_by: ${created_by} in school: ${school_id}.`);
    }

    if (teacherProfiles.length > 1) {
      console.warn(`Multiple teacher profiles found for created_by: ${created_by} in school: ${school_id}. Using the first one.`);
    }

    let recordsProcessed = 0;
    let errorsEncountered = [];

    const parsedData = JSON.parse(raw_data_json);

    if (data_type === 'local_teacher_data') {
      for (const row of parsedData) {
        try {
          const teacherCode = row.teacher_code;
          if (!teacherCode) {
            errorsEncountered.push(`Skipping row due to missing required field: teacher_code in row: ${JSON.stringify(row)}`);
            continue;
          }

          // The 'approved' status should already be set to false by LocalCSVImporter
          const { first_name, last_name, email, ...teacherCloudData } = row;
          
          const { error: upsertError } = await supabaseAdmin
            .from('teachers_cloud')
            .upsert({
              school_id: school_id,
              teacher_code: teacherCode,
              role: teacherCloudData.role || 'teacher',
              approved: teacherCloudData.approved === false ? false : true, // Explicitly use false, default to true if not provided
              department: teacherCloudData.department || null,
              user_id: teacherCloudData.user_id || null,
              is_deleted: teacherCloudData.is_deleted || false,
            });

          if (upsertError) {
            errorsEncountered.push(`Error upserting teacher ${teacherCode}: ${upsertError.message}`);
          } else {
            recordsProcessed++;
          }
        } catch (err) {
          errorsEncountered.push(`Unexpected error processing teacher row: ${err.message}`);
        }
      }
    } else {
      // Fallback for other undefined local import types
      errorsEncountered.push(`No specific processing logic for data_type: ${data_type} in process-local-imports. This function is for generic local imports.`);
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
    // Catch-all for unexpected errors
    console.error('Edge Function Error:', error.message);

    // Attempt to update import_staging_local to error status if possible
    // Note: import_staging_local is a local-only table, so this update is not possible from the Edge Function.
    // The frontend sync service will handle updating the local status based on this function's response.

    return new Response(JSON.stringify({ error: error.message, status: 'error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
