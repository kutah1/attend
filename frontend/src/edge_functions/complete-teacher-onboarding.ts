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
    const { schoolId, teacherCode, email, password, firstName, lastName } = await req.json()

    if (!schoolId || !teacherCode || !email || !password || !firstName || !lastName) {
      throw new Error('Missing required fields.');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // 1. Create user in Supabase Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Assuming email confirmation is desired
      user_metadata: { firstName, lastName },
    })

    if (authError) {
      throw new Error(`Failed to create auth user: ${authError.message}`);
    }

    const userId = authData.user.id;

    // 2. Update the existing teachers_cloud record to link user_id and set approved: false
    const { data: updatedTeacher, error: updateError } = await supabaseAdmin
      .from('teachers_cloud')
      .update({
        user_id: userId,
        approved: false, // Explicitly set to false, awaiting Headteacher approval
        // PII is not stored in teachers_cloud, but in teachers_local via sync
      })
      .eq('school_id', schoolId)
      .eq('teacher_code', teacherCode)
      .select()
      .single()

    if (updateError || !updatedTeacher) {
      // If updating teachers_cloud fails, attempt to delete the auth user to prevent orphaned accounts
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error(`Failed to link user to teacher profile: ${updateError?.message || 'Teacher profile not found.'}`);
    }

    return new Response(JSON.stringify({
      success: true,
      message: 'Teacher account created and pending approval.'
    }), {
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
