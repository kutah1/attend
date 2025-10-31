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

    // 1. Create the user in Supabase Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true,
      user_metadata: { 
        first_name: firstName,
        last_name: lastName,
        role: 'teacher',
        school_id: schoolId,
      },
    })

    if (authError) {
      if (authError.message.includes('already registered')) {
        throw new Error('A user with this email is already registered.');
      }
      throw new Error(`Failed to create user account: ${authError.message}`);
    }

    const userId = authData.user.id;

    // 2. Update the teacher profile in teachers_cloud
    const { error: teacherError } = await supabaseAdmin
      .from('teachers_cloud')
      .update({
        user_id: userId,
        // The 'approved' status is NOT changed here. It remains false.
      })
      .eq('school_id', schoolId)
      .eq('teacher_code', teacherCode)

    if (teacherError) {
      // If teacher profile update fails, delete the auth user to allow a retry.
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error(`Failed to update teacher profile: ${teacherError.message}`);
    }

    return new Response(JSON.stringify({ success: true, message: 'Onboarding complete! Please wait for headteacher approval.' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})