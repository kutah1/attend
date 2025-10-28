import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Define CORS headers for preflight and response
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle preflight OPTIONS request
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { firstName, lastName, email, password, schoolSlug } = await req.json()

    // Input validation
    if (!firstName || !lastName || !email || !password || !schoolSlug) {
      throw new Error('Missing required fields: firstName, lastName, email, password, schoolSlug');
    }

    // Initialize Supabase admin client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // 1. Find the school_id from the provided slug
    const { data: school, error: schoolError } = await supabaseAdmin
      .from('schools')
      .select('id')
      .eq('slug', schoolSlug)
      .single()

    if (schoolError) {
      if (schoolError.code === 'PGRST116') { // PGRST116 means no rows found
        throw new Error(`School with URL identifier '${schoolSlug}' not found. Please check the school code.`);
      } else {
        throw new Error(`Database error checking school slug: ${schoolError.message}`);
      }
    }
    if (!school) {
      throw new Error(`School with URL identifier '${schoolSlug}' not found. Please check the school code.`);
    }

    // 2. Create the user in Supabase Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true, // Auto-confirm email for simplicity in this flow
      user_metadata: { 
        first_name: firstName,
        last_name: lastName,
        role: 'teacher',
        school_id: school.id, // Add school_id to user_metadata
      },
    })

    if (authError) {
      // Handle case where user might already exist
      if (authError.message.includes('already registered')) {
        throw new Error('A user with this email is already registered.');
      }
      throw new Error(`Failed to create user account: ${authError.message}`);
    }

    const userId = authData.user.id;

    // 3. Create the teacher profile in teachers_cloud, pending approval
    const teacherCode = `${firstName.toLowerCase()}${Math.floor(100 + Math.random() * 900)}`;
    const { error: teacherError } = await supabaseAdmin
      .from('teachers_cloud')
      .insert({
        user_id: userId,
        school_id: school.id,
        teacher_code: teacherCode,
        role: 'teacher',
        approved: false, // The crucial part of the approval flow
      })

    if (teacherError) {
      // If teacher profile creation fails, we should ideally delete the auth user to allow a retry.
      // This makes the function more robust.
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error(`Failed to create teacher profile: ${teacherError.message}`);
    }

    // 4. Return a success response
    return new Response(JSON.stringify({ success: true, message: 'Registration request sent successfully. Please wait for approval.' }), {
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
