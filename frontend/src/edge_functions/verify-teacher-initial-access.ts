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
    const { schoolSlug, teacherCode } = await req.json()
    console.log('Received request for verify-teacher-initial-access:', { schoolSlug, teacherCode });

    if (!schoolSlug || !teacherCode) {
      throw new Error('Missing schoolSlug or teacherCode.');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // 1. Find the school by slug
    const { data: school, error: schoolError } = await supabaseAdmin
      .from('schools')
      .select('id')
      .eq('slug', schoolSlug)
      .single()

    console.log('School query result:', { school, schoolError });

    if (schoolError || !school) {
      throw new Error('School not found or database error.');
    }

    const schoolId = school.id;

    // 2. Find the teacher by schoolId and teacherCode
    const { data: teacher, error: teacherError } = await supabaseAdmin
      .from('teachers_cloud')
      .select('id, approved, user_id')
      .eq('school_id', schoolId)
      .eq('teacher_code', teacherCode)
      .single()

    console.log('Teacher query result:', { teacher, teacherError });

    if (teacherError || !teacher) {
      throw new Error('Teacher not found or database error.');
    }

    // 3. Check if teacher is already approved or has a user_id
    if (teacher.approved) {
      throw new Error('Teacher is already approved. Please log in.');
    }
    if (teacher.user_id) {
      throw new Error('Teacher already has an account. Please log in or reset password.');
    }

    console.log('Verification successful for:', { schoolId, teacherCode });

    return new Response(JSON.stringify({
      success: true,
      schoolId,
      teacherCode,
      message: 'Verification successful.'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error) {
    console.error('Error in verify-teacher-initial-access:', error);
    return new Response(JSON.stringify({ error: error.message, details: error }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
