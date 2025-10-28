# Supabase Edge Function: process-staged-import

This file contains the code and deployment instructions for the `process-staged-import` Edge Function.

## 1. Create the Edge Function

Create a new Edge Function in your Supabase project named `process-staged-import`.

## 2. Add the Edge Function Code

Copy and paste the following TypeScript code into the `index.ts` file for the new function:

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { Buffer } from 'https://deno.land/std@0.168.0/io/buffer.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Function to generate a random secret key
const generateSecretKey = () => {
  const randomBytes = crypto.getRandomValues(new Uint8Array(16));
  return new Buffer(randomBytes).toString('hex');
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

    if (schoolError) throw schoolError;

    // 2. Create the Headteacher profile
    const teacherCode = `HT-${firstName.slice(0, 3).toUpperCase()}${Math.floor(100 + Math.random() * 900)}`;
    const { data: teacher, error: teacherError } = await supabaseAdmin
      .from('teachers_cloud')
      .insert({
        teacher_code: teacherCode,
        school_id: school.id,
        user_id: userId,
        email: email,         // Add this
        first_name: firstName,  // Add this
        last_name: lastName,    // Add this
        role: 'headteacher',
        approved: true, // Headteacher is auto-approved
      })
      .select('id, teacher_code, school_id, user_id, email, first_name, last_name, role, approved, created_at, updated_at')
      .single();

    if (teacherError) {
      // If this fails, attempt to roll back the school creation
      await supabaseAdmin.from('schools').delete().eq('id', school.id);
      throw teacherError;
    }

    // 3. Return the created school and teacher data
    return new Response(JSON.stringify({ school, teacher }), {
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
```

## 3. Set the Secrets

In the **Secrets** tab for the function, make sure you have the `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` secrets set, just like you did for the `create-school-and-teacher` function.

## 4. Deploy the Function

Deploy the new function.