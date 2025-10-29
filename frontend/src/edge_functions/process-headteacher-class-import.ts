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
    const { schoolId, csvData } = await req.json()

    if (!schoolId || !Array.isArray(csvData) || csvData.length === 0) {
      throw new Error('Missing schoolId or csvData.');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    let results = { processed: 0, merged: 0, created: 0, errors: [] };

    for (const row of csvData) {
      const name = row.name;
      const grade = row.grade;
      const section = row.section;
      const room = row.room;
      const schedule = row.schedule;

      if (!name) {
        results.errors.push(`Skipping row due to missing required field 'name': ${JSON.stringify(row)}`);
        continue;
      }

      results.processed++;

      // Check for existing class
      const { data: existingClass, error: fetchError } = await supabaseAdmin
        .from('classes')
        .select('id, name, grade, section, room, schedule')
        .eq('school_id', schoolId)
        .eq('name', name)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 means no rows found
        results.errors.push(`Database error checking class ${name}: ${fetchError.message}`);
        continue;
      }

      if (existingClass) {
        // Merge logic: update fields if provided in CSV
        const updates = {};
        if (grade && existingClass.grade !== grade) updates.grade = grade;
        if (section && existingClass.section !== section) updates.section = section;
        if (room && existingClass.room !== room) updates.room = room;
        if (schedule && existingClass.schedule !== schedule) updates.schedule = schedule;

        if (Object.keys(updates).length > 0) {
          const { error: updateError } = await supabaseAdmin
            .from('classes')
            .update(updates)
            .eq('id', existingClass.id);
          if (updateError) results.errors.push(`Error merging class ${name}: ${updateError.message}`);
          else results.merged++;
        } else {
          results.processed--; // Not merged, not created, just processed
        }
      } else {
        // Create new class
        const { error: createError } = await supabaseAdmin
          .from('classes')
          .insert({
            school_id: schoolId,
            name: name,
            grade: grade || null,
            section: section || null,
            room: room || null,
            schedule: schedule || null,
          });
        if (createError) results.errors.push(`Error creating class ${name}: ${createError.message}`);
        else results.created++;
      }
    }

    const message = `Headteacher class import complete: ${results.created} created, ${results.merged} merged, ${results.errors.length} errors.`;

    return new Response(JSON.stringify({ success: true, message, results }), {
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
