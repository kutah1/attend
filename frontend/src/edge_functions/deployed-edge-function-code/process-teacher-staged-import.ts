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
    const { importId, schoolId, dataType, rawDataJson } = await req.json()
    const records = JSON.parse(rawDataJson)

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    if (dataType === 'student') {
      const studentsToInsert = records.map(record => ({
        school_id: schoolId,
        student_code: record.student_code,
        // CRITICAL: DO NOT INSERT PII (first_name, last_name) into students_cloud
        class_id: record.class_id,
        status: 'pending_approval', // As per GEMINI.md workflow
      }));

      const { error } = await supabase.from('students_cloud').insert(studentsToInsert)
      if (error) throw error

    } else if (dataType === 'teacher') {
      // Assuming teacher imports from teachers also need approval for PII separation.
      // If teachers are directly approved, this needs adjustment.
      const teachersToInsert = records.map(record => ({
        school_id: schoolId,
        teacher_code: record.teacher_code,
        // CRITICAL: DO NOT INSERT PII (first_name, last_name, email) into teachers_cloud if segregated
        // teachers_cloud schema in GEMINI.md only has: id, teacher_code, school_id, user_id, role, approved
        role: record.role || 'teacher', // Default to 'teacher' if not provided
        approved: false, // Pending approval for teacher-initiated import
      }));

      const { error } = await supabase.from('teachers_cloud').insert(teachersToInsert)
      if (error) throw error

    } else {
      throw new Error(`Unsupported data type: ${dataType}`)
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
