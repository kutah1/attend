# Supabase Edge Function: process-staged-import

This file contains the code and deployment instructions for the `process-staged-import` Edge Function.

## 1. Create the Edge Function

Create a new Edge Function in your Supabase project named `process-staged-import`.

## 2. Add the Edge Function Code

Copy and paste the following TypeScript code into the `index.ts` file for the new function:

```typescript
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
        first_name: record.first_name,
        last_name: record.last_name,
        class_id: record.class_id,
        status: 'enrolled',
      }));

      const { error } = await supabase.from('students_cloud').insert(studentsToInsert)
      if (error) throw error

    } else if (dataType === 'teacher') {
      const teachersToInsert = records.map(record => ({
        school_id: schoolId,
        teacher_code: record.teacher_code,
        first_name: record.first_name,
        last_name: record.last_name,
        email: record.email,
        role: record.role || 'teacher',
        approved: true,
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
```

## 3. Set the Secrets

In the **Secrets** tab for the function, make sure you have the `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` secrets set, just like you did for the `create-school-and-teacher` function.

## 4. Deploy the Function

Deploy the new function.