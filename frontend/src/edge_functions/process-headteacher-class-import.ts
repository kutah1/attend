import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

/**
 * Edge Function: Headteacher Class Import Processor
 * - Imports or updates class records in the 'classes' table
 * - Handles merging, validation, and detailed error tracking
 */
serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Parse and validate body
    const body = await req.json()
    const { localImportStagingId, school_id, data_type, raw_data_json, created_by } = body

    if (!localImportStagingId || !school_id || !data_type || !raw_data_json || !created_by) {
      return new Response(
        JSON.stringify({
          error: 'Missing required fields in request body for headteacher class import processing.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }

    // Initialize Supabase client with service role key
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: {
          headers: { 'x-supabase-role': 'service_role' },
        },
      },
    )

    const parsedData = JSON.parse(raw_data_json)
    let recordsProcessed = 0
    const errorsEncountered: string[] = []

    for (const row of parsedData) {
      try {
        const { name, grade, section, room, schedule } = row

        // Validate required field
        if (!name) {
          errorsEncountered.push(`Skipping row due to missing required field 'name': ${JSON.stringify(row)}`)
          continue
        }

        // 1. Check for existing class
        const { data: existingClass, error: fetchError } = await supabaseAdmin
          .from('classes')
          .select('id, name, grade, section, room, schedule')
          .eq('school_id', school_id)
          .eq('name', name)
          .maybeSingle()

        if (fetchError) {
          errorsEncountered.push(`Database error checking class '${name}': ${fetchError.message}`)
          continue
        }

        if (existingClass) {
          // 2. Merge logic – only update changed fields
          const updates: Record<string, unknown> = {}
          if (grade && existingClass.grade !== grade) updates.grade = grade
          if (section && existingClass.section !== section) updates.section = section
          if (room && existingClass.room !== room) updates.room = room
          if (schedule && existingClass.schedule !== schedule) updates.schedule = schedule

          if (Object.keys(updates).length > 0) {
            const { error: updateError } = await supabaseAdmin
              .from('classes')
              .update(updates)
              .eq('id', existingClass.id)

            if (updateError) {
              errorsEncountered.push(`Error updating class '${name}': ${updateError.message}`)
            } else {
              recordsProcessed++
            }
          } else {
            // No updates required, still count as processed
            recordsProcessed++
          }
        } else {
          // 3. Insert new class
          const { error: createError } = await supabaseAdmin
            .from('classes')
            .insert({
              school_id,
              name,
              grade: grade || null,
              section: section || null,
              room: room || null,
              schedule: schedule || null,
            })

          if (createError) {
            errorsEncountered.push(`Error creating class '${name}': ${createError.message}`)
          } else {
            recordsProcessed++
          }
        }
      } catch (innerErr) {
        errorsEncountered.push(`Unexpected error processing row: ${innerErr.message}`)
      }
    }

    // 4. Build summary response
    const newStatus =
      errorsEncountered.length > 0 ? 'processed_with_errors' : 'processed_successfully'
    const message = `Headteacher class import complete: ${recordsProcessed} processed, ${errorsEncountered.length} errors.`

    return new Response(
      JSON.stringify({
        status: newStatus,
        recordsProcessed,
        errorsEncountered,
        message,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: errorsEncountered.length > 0 ? 202 : 200,
      },
    )
  } catch (err) {
    console.error('Unexpected server error:', err)
    return new Response(
      JSON.stringify({ error: 'Server error', details: err.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
    )
  }
})
