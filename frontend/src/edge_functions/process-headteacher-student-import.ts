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
    const { schoolId, csvData } = await req.json()

    if (!schoolId || !Array.isArray(csvData) || csvData.length === 0) {
      throw new Error('Missing schoolId or csvData.');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    let results = { processed: 0, merged: 0, created: 0, errors: [] };

    for (const row of csvData) {
      const studentCode = row.student_code;
      const className = row.class_name; // Expect className instead of classId

      if (!studentCode || !className) {
        results.errors.push(`Skipping row due to missing required fields: student_code or class_name in row: ${JSON.stringify(row)}`);
        continue;
      }

      // 1. Look up class_id from classes table using className and schoolId
      const { data: classRecord, error: classError } = await supabaseAdmin
        .from('classes')
        .select('id')
        .eq('school_id', schoolId)
        .eq('name', className)
        .single();

      if (classError || !classRecord) {
        results.errors.push(`Skipping student ${studentCode}: Class '${className}' not found for school ${schoolId}.`);
        continue;
      }
      const classId = classRecord.id;

      results.processed++;

      // Check for existing student
      const { data: existingStudent, error: fetchError } = await supabaseAdmin
        .from('students_cloud')
        .select('id, student_code, class_id, status')
        .eq('school_id', schoolId)
        .eq('student_code', studentCode)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 means no rows found
        results.errors.push(`Database error checking student ${studentCode}: ${fetchError.message}`);
        continue;
      }

      if (existingStudent) {
        // Merge logic: update empty fields
        const updates = {};
        if (!existingStudent.class_id && classId) updates.class_id = classId;
        // Add other mergeable fields here

        if (Object.keys(updates).length > 0) {
          const { error: updateError } = await supabaseAdmin
            .from('students_cloud')
            .update(updates)
            .eq('id', existingStudent.id);
          if (updateError) results.errors.push(`Error merging student ${studentCode}: ${updateError.message}`);
          else results.merged++;
        } else {
          results.processed--; // Not merged, not created, just processed
        }
      } else {
        // Create new student
        const { error: createError } = await supabaseAdmin
          .from('students_cloud')
          .insert({
            school_id: schoolId,
            student_code: studentCode,
            class_id: classId,
            status: 'enrolled', // Headteacher imports are directly enrolled
          });
        if (createError) results.errors.push(`Error creating student ${studentCode}: ${createError.message}`);
        else results.created++;
      }
    }

    const message = `Headteacher student import complete: ${results.created} created, ${results.merged} merged, ${results.errors.length} errors.`;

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
