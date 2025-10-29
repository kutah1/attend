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
    const { schoolId, dataType, csvData, created_by_role } = await req.json()

    if (!schoolId || !dataType || !Array.isArray(csvData) || csvData.length === 0) {
      throw new Error('Missing schoolId, dataType, or csvData.');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    const isHeadteacher = created_by_role === 'headteacher';
    let results = { processed: 0, merged: 0, created: 0, errors: [] };

    if (dataType === 'teacher') {
      for (const row of csvData) {
        const teacherCode = row.teacher_code;
        const email = row.email;

        if (!teacherCode || !email) {
          results.errors.push(`Skipping row due to missing required fields: ${JSON.stringify(row)}`);
          continue;
        }

        results.processed++;

        const { data: existingTeacher, error: fetchError } = await supabaseAdmin
          .from('teachers_cloud')
          .select('id')
          .eq('school_id', schoolId)
          .eq('teacher_code', teacherCode)
          .single();

        if (fetchError && fetchError.code !== 'PGRST116') {
          results.errors.push(`Database error checking teacher ${teacherCode}: ${fetchError.message}`);
          continue;
        }

        if (!existingTeacher) {
           const { error: createError } = await supabaseAdmin
            .from('teachers_cloud')
            .insert({
              school_id: schoolId,
              teacher_code: teacherCode,
              role: 'teacher',
              approved: isHeadteacher, // Only headteacher can pre-approve
            });
          if (createError) results.errors.push(`Error creating teacher ${teacherCode}: ${createError.message}`);
          else results.created++;
        }
      }
    } else if (dataType === 'student') {
      for (const row of csvData) {
        const studentCode = row.student_code;
        const classId = row.class_id;

        if (!studentCode || !classId) {
          results.errors.push(`Skipping row due to missing required fields: ${JSON.stringify(row)}`);
          continue;
        }

        results.processed++;

        const { data: existingStudent, error: fetchError } = await supabaseAdmin
          .from('students_cloud')
          .select('id')
          .eq('school_id', schoolId)
          .eq('student_code', studentCode)
          .single();

        if (fetchError && fetchError.code !== 'PGRST116') {
          results.errors.push(`Database error checking student ${studentCode}: ${fetchError.message}`);
          continue;
        }

        if (!existingStudent) {
          const { error: createError } = await supabaseAdmin
            .from('students_cloud')
            .insert({
              school_id: schoolId,
              student_code: studentCode,
              class_id: classId,
              status: isHeadteacher ? 'enrolled' : 'pending_approval',
            });
          if (createError) results.errors.push(`Error creating student ${studentCode}: ${createError.message}`);
          else results.created++;
        }
      }
    } else {
      throw new Error(`Unsupported data type: ${dataType}`);
    }

    const message = `Import complete: ${results.created} created, ${results.merged} merged, ${results.errors.length} errors.`;

    return new Response(JSON.stringify({ success: true, message, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
