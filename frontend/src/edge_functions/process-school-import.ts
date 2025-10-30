import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { parse as parseCsv } from 'https://deno.land/std@0.168.0/encoding/csv.ts';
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
    const { schoolId, files } = await req.json();
    if (!schoolId || !files || !Array.isArray(files) || files.length === 0) {
      throw new Error('Missing schoolId or files array.');
    }
    const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const results = {};
    // Process files in a specific order to handle dependencies (e.g., classes before students)
    const fileOrder = [
      'classes.csv',
      'teachers.csv',
      'students.csv'
    ];
    for (const fileName of fileOrder){
      const file = files.find((f)=>f.name === fileName);
      if (!file) continue; // File might not be provided
      const fileContent = file.content; // Base64 encoded content
      const decodedContent = new TextDecoder().decode(Uint8Array.from(atob(fileContent), (c)=>c.charCodeAt(0)));
      const parsedData = await parseCsv(decodedContent, {
        skipFirstRow: true
      });
      if (fileName === 'classes.csv') {
        const classesToInsert = parsedData.map((row)=>({
            school_id: schoolId,
            name: row[0]
          }));
        const { error } = await supabaseAdmin.from('classes').upsert(classesToInsert, {
          onConflict: 'school_id,name'
        });
        if (error) throw error;
        results.classes = {
          success: true,
          count: classesToInsert.length
        };
      } else if (fileName === 'teachers.csv') {
        const teachersToInsert = parsedData.map((row)=>({
            school_id: schoolId,
            teacher_code: row[0],
            first_name: row[1],
            last_name: row[2],
            email: row[3],
            role: row[4] || 'teacher',
            approved: false
          }));
        // This is a simplified insert. Real implementation would involve auth.admin.createUser and linking user_id
        const { error } = await supabaseAdmin.from('teachers_cloud').upsert(teachersToInsert, {
          onConflict: 'school_id,teacher_code'
        });
        if (error) throw error;
        results.teachers = {
          success: true,
          count: teachersToInsert.length
        };
      } else if (fileName === 'students.csv') {
        const studentsToInsert = parsedData.map((row)=>({
            school_id: schoolId,
            student_code: row[0],
            first_name: row[1],
            last_name: row[2],
            class_id: row[3],
            status: 'enrolled'
          }));
        const { error } = await supabaseAdmin.from('students_cloud').upsert(studentsToInsert, {
          onConflict: 'school_id,student_code'
        });
        if (error) throw error;
        results.students = {
          success: true,
          count: studentsToInsert.length
        };
      }
    }
    return new Response(JSON.stringify({
      success: true,
      results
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
      status: 400,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      }
    });
  }
});
