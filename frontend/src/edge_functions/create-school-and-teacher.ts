import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Function to generate a random secret key without using deprecated Buffer
const generateSecretKey = () => {
  const randomBytes = crypto.getRandomValues(new Uint8Array(16));
  // Manually convert byte array to a hex string
  return Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { schoolName, schoolSlug, userId, email, firstName, lastName } = await req.json();

    if (!schoolName || !schoolSlug || !userId || !email || !firstName || !lastName) {
      throw new Error('Missing required fields.');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    // Check if school slug already exists
    const { data: existingSchool, error: checkError } = await supabaseAdmin
      .from('schools')
      .select('id')
      .eq('slug', schoolSlug)
      .single();

    if (checkError && checkError.code !== 'PGRST116') { // PGRST116 means no rows found
      throw new Error(`Database error checking school slug: ${checkError.message}`);
    }
    if (existingSchool) {
      throw new Error(`School with URL identifier '${schoolSlug}' already exists. Please choose a different name.`);
    }

    // 1. Create the school
    const { data: school, error: schoolError } = await supabaseAdmin
      .from('schools')
      .insert({ 
        name: schoolName, 
        slug: schoolSlug,
        secret_key: generateSecretKey(),
      })
      .select('id, slug, name, plan_code, created_at, updated_at, secret_key')
      .single();

    if (schoolError) {
      throw new Error(`Failed to create school: ${schoolError.message}`);
    }

    // 2. Create the Headteacher profile
    const teacherCode = `HT-${firstName.slice(0, 3).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;
    const { data: teacher, error: teacherError } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true,
      user_metadata: {
        first_name: firstName,
        last_name: lastName,
        role: 'headteacher',
        school_id: school.id, // Add school_id to user_metadata
      },
    });

    if (teacherError) {
      throw new Error(`Failed to create user account: ${teacherError.message}`);
    }

    const userId = teacher.user.id;

    // 3. Create the Headteacher profile in teachers_cloud
    const { error: insertTeacherError } = await supabaseAdmin
      .from('teachers_cloud')
      .insert({
        teacher_code: teacherCode,
        school_id: school.id,
        user_id: userId,
        role: 'headteacher',
        approved: true,
        department: null,
      })
      .select('id, teacher_code, school_id, user_id, role, approved, department, created_at, updated_at')
      .single();

    if (insertTeacherError) {
      await supabaseAdmin.from('schools').delete().eq('id', school.id);
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error(`Failed to create headteacher profile: ${insertTeacherError.message}`);
    }

    // 4. Return the created school and teacher data
    return new Response(JSON.stringify({ school, teacher: { ...teacher.user, profile: teacher } }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});