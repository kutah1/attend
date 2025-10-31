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
    const { userIds } = await req.json()

    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      throw new Error('Missing or invalid userIds array.');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    const piiData = [];

    for (const userId of userIds) {
      const { data: user, error: userError } = await supabaseAdmin.auth.admin.getUserById(userId);

      if (userError) {
        console.error(`Error fetching user ${userId}:`, userError.message);
        // Optionally, skip this user or throw a more specific error
        continue;
      }

      if (user && user.user_metadata) {
        piiData.push({
          userId: userId,
          firstName: user.user_metadata.first_name || '',
          lastName: user.user_metadata.last_name || '',
          email: user.email || '', // Email is directly on the user object
        });
      }
    }

    return new Response(JSON.stringify({ success: true, piiData }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error) {
    console.error('Error in get-teacher-pii:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
