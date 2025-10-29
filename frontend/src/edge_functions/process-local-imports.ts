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

    const userRole = teacherProfiles[0].role;
    const parsedData = JSON.parse(raw_data_json);

    let recordsProcessed = 0;
    let errorsEncountered = [];

    // 3. Process data based on data_type
    switch (data_type) {
      case 'student':
      case 'local_student_data':
        for (const row of parsedData) {
          try {
            // Basic validation
            if (!row.first_name || !row.last_name || !row.student_code) {
              throw new Error('Missing required student fields (first_name, last_name, student_code).');
            }

            const studentStatus = userRole === 'headteacher' ? 'enrolled' : 'pending_approval';

            let classId = null;
            if (row.class_name) {
              const { data: classData, error: classError } = await supabaseAdmin
                .from('classes')
                .select('id')
                .eq('school_id', school_id)
                .eq('name', row.class_name)
                .single();

              if (classError && classError.code !== 'PGRST116') {
                throw new Error(`Database error finding class ${row.class_name}: ${classError.message}`);
              }
              if (classData) {
                classId = classData.id;
              } else {
                errorsEncountered.push(`Class '${row.class_name}' not found for student ${row.student_code}. Student will be imported without a class.`);
              }
            }

            // Check if student already exists to prevent duplicates
            const { data: existingStudents, error: checkStudentError } = await supabaseAdmin
              .from('students_cloud')
              .select('id')
              .eq('school_id', school_id)
              .eq('student_code', row.student_code);

            if (checkStudentError) {
              throw new Error(`Database error checking existing student: ${checkStudentError.message}`);
            }

            if (existingStudents && existingStudents.length > 0) {
              console.warn(`Student with code ${row.student_code} already exists. Skipping.`);
              continue;
            }

            const { error: insertError } = await supabaseAdmin
              .from('students_cloud')
              .insert({
                id: crypto.randomUUID(),
                school_id: school_id,
                student_code: row.student_code,
                class_id: classId, // Use the resolved classId
                status: studentStatus,
                enrolled_at: row.enrolled_at || new Date().toISOString(),
                is_deleted: false,
              });

            if (insertError) {
              throw new Error(`Failed to insert student ${row.student_code}: ${insertError.message}`);
            }
            recordsProcessed++;
          } catch (err) {
            errorsEncountered.push(`Student import error for row ${JSON.stringify(row)}: ${err.message}`);
          }
        }
        break;
      case 'class':
      case 'local_class_data':
        for (const row of parsedData) {
          try {
            if (!row.name) {
              throw new Error('Missing required class field (name).');
            }

            // Check if class already exists
            const { data: existingClasses, error: checkClassError } = await supabaseAdmin
              .from('classes')
              .select('id')
              .eq('school_id', school_id)
              .eq('name', row.name);

            if (checkClassError) {
              throw new Error(`Database error checking existing class: ${checkClassError.message}`);
            }

            if (existingClasses && existingClasses.length > 0) {
              console.warn(`Class with name ${row.name} already exists. Skipping.`);
              continue;
            }

            const { error: insertError } = await supabaseAdmin

              .from('classes')

              .insert({                id: crypto.randomUUID(),
                school_id: school_id,
                name: row.name,
                grade: row.grade || null,
                section: row.section || null,
                room: row.room || null,
                schedule: row.schedule || null,
                is_deleted: false,
              });

            if (insertError) {
              throw new Error(`Failed to insert class ${row.name}: ${insertError.message}`);
            }
            recordsProcessed++;
          } catch (err) {
            errorsEncountered.push(`Class import error for row ${JSON.stringify(row)}: ${err.message}`);
          }
        }
        break;
      case 'teacher':
      case 'local_teacher_data':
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

            const { error: insertError } = await supabaseAdmin
              .from('teachers_cloud')
              .insert({
                id: crypto.randomUUID(),
                school_id: school_id,
                teacher_code: row.teacher_code,
                role: row.role || 'teacher',
                approved: userRole === 'headteacher' ? true : false,
                department: row.department || null,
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
        break;
      default:
        errorsEncountered.push(`Unknown data_type: ${data_type}`);
    }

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
