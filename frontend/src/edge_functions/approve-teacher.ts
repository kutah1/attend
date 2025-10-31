import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle preflight request
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { teacher_id, updates } = await req.json()

    if (!teacher_id) {
      throw new Error('Missing required field: teacher_id')
    }

    // Validate updates field
    if (updates && typeof updates !== 'object') {
      throw new Error("The 'updates' field must be an object.")
    }

    // Create Supabase admin client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Prepare the update payload
    const updatePayload = {
      ...(updates || {}),
      approved: true, // Always approve
    }

    // Update the teacher record
    const { error } = await supabaseAdmin
      .from('teachers_cloud')
      .update(updatePayload)
      .eq('id', teacher_id)

    if (error) throw error

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Teacher approved and updated successfully.',
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    console.error('Error in teacher approval function:', error)
    return new Response(
      JSON.stringify({ error: error.message ?? 'Unknown error occurred' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
