import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};
serve(async (req)=>{
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: corsHeaders
    });
  }
  try {
    const { teacher_id } = await req.json();
    if (!teacher_id) {
      throw new Error('Missing required field: teacher_id');
    }
    const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    // First, get the user_id from the teacher record before deleting it
    const { data: teacher, error: fetchError } = await supabaseAdmin.from('teachers_cloud').select('user_id').eq('id', teacher_id).single();
    if (fetchError || !teacher) {
      throw new Error('Teacher not found or could not be fetched.');
    }
    // Delete the teacher profile record
    const { error: deleteProfileError } = await supabaseAdmin.from('teachers_cloud').delete().eq('id', teacher_id);
    if (deleteProfileError) throw deleteProfileError;
    // Finally, delete the user from auth
    const { error: deleteAuthError } = await supabaseAdmin.auth.admin.deleteUser(teacher.user_id);
    if (deleteAuthError) {
      // If this fails, the profile is already gone, so the user can try signing up again.
      console.warn(`Failed to delete auth user ${teacher.user_id}. They may need to be manually removed.`);
    }
    return new Response(JSON.stringify({
      success: true,
      message: 'Teacher rejected and data deleted.'
    }), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      },
      status: 200
    });
  } catch (error) {
    return new Response(JSON.stringify({
      error: error.message
    }), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      },
      status: 400
    });
  }
});
