import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { stringify as stringifyCsv } from 'https://deno.land/std@0.168.0/encoding/csv.ts';
import { ZipWriter } from 'https://deno.land/x/zip@v1.2.3/mod.ts';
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
    const { schoolId } = await req.json();
    if (!schoolId) {
      throw new Error('Missing schoolId.');
    }
    const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const zipWriter = new ZipWriter();
    // Export Classes
    const { data: classes, error: classesError } = await supabaseAdmin.from('classes').select('name').eq('school_id', schoolId);
    if (classesError) throw classesError;
    if (classes && classes.length > 0) {
      const classesCsv = await stringifyCsv(classes);
      await zipWriter.add('classes.csv', new TextEncoder().encode(classesCsv));
    }
    // Export Teachers
    const { data: teachers, error: teachersError } = await supabaseAdmin.from('teachers_cloud').select('teacher_code,role,approved,department').eq('school_id', schoolId);
    if (teachersError) throw teachersError;
    if (teachers && teachers.length > 0) {
      const teachersCsv = await stringifyCsv(teachers);
      await zipWriter.add('teachers.csv', new TextEncoder().encode(teachersCsv));
    }
    // Export Students
    const { data: students, error: studentsError } = await supabaseAdmin.from('students_cloud').select('student_code,class_id,status').eq('school_id', schoolId);
    if (studentsError) throw studentsError;
    if (students && students.length > 0) {
      const studentsCsv = await stringifyCsv(students);
      await zipWriter.add('students.csv', new TextEncoder().encode(studentsCsv));
    }
    // Finalize the zip file
    const zipBlob = await zipWriter.close();
    // Upload to Supabase Storage (optional, or return as direct download)
    // For simplicity, we'll return it as a base64 encoded string for now.
    const reader = new FileReader();
    reader.readAsDataURL(zipBlob);
    return new Promise((resolve, reject)=>{
      reader.onloadend = async ()=>{
        const base64data = reader.result.split(',')[1];
        resolve(new Response(JSON.stringify({
          success: true,
          zipFile: base64data
        }), {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json'
          },
          status: 200
        }));
      };
      reader.onerror = reject;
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
