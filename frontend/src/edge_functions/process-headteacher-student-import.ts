import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
}

/**
 * Deno edge function to process headteacher student imports.
 * Merges or inserts records into students_cloud, resolving class names to IDs.
 */
serve(async (req) => {
  // Handle preflight requests for CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json()
    const { localImportStagingId, school_id, data_type, raw_data_json, created_by } = body

    // Validate required fields
    if (!localImportStagingId || !school_id || !data_type || !raw_data_json || !created_by) {
      return new Response(
        JSON.stringify({
          error: 'Missing required fields in request body for headteacher student import processing.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }

    // Initialize Supabase client (service role)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
          flowType: 'pkce',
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
        const { first_name, last_name, ...studentCloudData } = row
        const studentCode = studentCloudData.student_code
        const className = studentCloudData.class_name

        if (!studentCode || !className) {
          errorsEncountered.push(
            `Skipping row due to missing required fields: student_code or class_name in row: ${JSON.stringify(row)}`,
          )
          continue
        }

        // 1. Look up class_id from classes table
        const { data: classRecord, error: classError } = await supabaseAdmin
          .from('classes')
          .select('id')
          .eq('school_id', school_id)
          .eq('name', className)
          .maybeSingle()

        if (classError || !classRecord) {
          errorsEncountered.push(
            `Skipping student ${studentCode}: Class '${className}' not found for school ${school_id}.`,
          )
          continue
        }

        const classId = classRecord.id

        // 2. Check for existing student
        const { data: existingStudent, error: fetchError } = await supabaseAdmin
          .from('students_cloud')
          .select('id, student_code, class_id, status')
          .eq('school_id', school_id)
          .eq('student_code', studentCode)
          .maybeSingle()

        if (fetchError) {
          errorsEncountered.push(
            `Database error checking student ${studentCode}: ${fetchError.message}`,
          )
          continue
        }

        // 3. Merge or insert
        if (existingStudent) {
          const updates: Record<string, unknown> = {}

          if (classId && existingStudent.class_id !== classId) {
            updates.class_id = classId
          }

          if (Object.keys(updates).length > 0) {
            const { error: updateError } = await supabaseAdmin
              .from('students_cloud')
              .update(updates)
              .eq('id', existingStudent.id)

            if (updateError) {
              errorsEncountered.push(
                `Error merging student ${studentCode}: ${updateError.message}`,
              )
            } else {
              recordsProcessed++
            }
          }
        } else {
          const { error: createError } = await supabaseAdmin
            .from('students_cloud')
            .insert({
              school_id,
              student_code: studentCode,
              class_id: classId,
              status: 'enrolled',
              enrolled_at: studentCloudData.enrolled_at || new Date().toISOString(),
            })

          if (createError) {
            errorsEncountered.push(
              `Error creating student ${studentCode}: ${createError.message}`,
            )
          } else {
            recordsProcessed++
          }
        }
      } catch (innerErr) {
        errorsEncountered.push(`Unexpected error for a row: ${innerErr.message}`)
      }
    }

    // Determine import result status
    const newStatus =
      errorsEncountered.length > 0
        ? 'processed_with_errors'
        : 'processed_successfully'
    const message = `Headteacher student import complete: ${recordsProcessed} processed, ${errorsEncountered.length} errors.`

    return new Response(
      JSON.stringify({ status: newStatus, recordsProcessed, errorsEncountered, message }),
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
