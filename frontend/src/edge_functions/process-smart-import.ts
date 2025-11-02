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
    const { schoolId, dataType, csvData, importerRole } = await req.json();
    if (!schoolId || !dataType || !Array.isArray(csvData) || csvData.length === 0) {
      throw new Error('Missing schoolId, dataType, or csvData.');
    }
    const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const isHeadteacher = importerRole === 'headteacher';
    let results = {
      processed: 0,
      merged: 0,
      created: 0,
      errors: []
    };
    if (dataType === 'teacher') {
      for (const row of csvData){
        const teacherCode = row.teacher_code;
        const department = row.department;
        if (!teacherCode) {
          results.errors.push(`Skipping row due to missing required field: teacher_code in row: ${JSON.stringify(row)}`);
          continue;
        }
        results.processed++;
        // Check for existing teacher
        const { data: existingTeacher, error: fetchError } = await supabaseAdmin.from('teachers_cloud').select('id, teacher_code, department') // Select fields that can be merged
        .eq('school_id', schoolId).eq('teacher_code', teacherCode).single();
        if (fetchError && fetchError.code !== 'PGRST116') {
          results.errors.push(`Database error checking teacher ${teacherCode}: ${fetchError.message}`);
          continue;
        }
        if (existingTeacher) {
          // Merge logic: update empty fields
          const updates = {};
          if (!existingTeacher.department && department) updates.department = department;
          // Add other mergeable fields here
          if (Object.keys(updates).length > 0) {
            const { error: updateError } = await supabaseAdmin.from('teachers_cloud').update(updates).eq('id', existingTeacher.id);
            if (updateError) results.errors.push(`Error merging teacher ${teacherCode}: ${updateError.message}`);
            else results.merged++;
          } else {
            results.processed--; // Not merged, not created, just processed
          }
        } else {
          // Create new teacher
          const { error: createError } = await supabaseAdmin.from('teachers_cloud').insert({
            school_id: schoolId,
            teacher_code: teacherCode,
            department: department || null,
            role: 'teacher',
            approved: false, // Always pending approval
            user_id: null, // User ID will be linked during onboarding
          });
          if (createError) results.errors.push(`Error creating teacher ${teacherCode}: ${createError.message}`);
          else results.created++;
        }
      }
    } else if (dataType === 'student') {
      for (const row of csvData){
        const studentCode = row.student_code;
        const className = row.class_name; // Expect className instead of classId

        if (!studentCode || !className) {
          results.errors.push(`Skipping row due to missing required fields: student_code or class_name in row: ${JSON.stringify(row)}`);
          continue;
        }

        // 1. Look up class_id from classes table using className and schoolId
        const { data: classRecord, error: classError } = await supabaseAdmin
          .from('classes')
          .select('id')
          .eq('school_id', schoolId)
          .eq('name', className)
          .single();

        if (classError || !classRecord) {
          results.errors.push(`Skipping student ${studentCode}: Class '${className}' not found for school ${schoolId}.`);
          continue;
        }
        const classId = classRecord.id;

        results.processed++;
        // Check for existing student
        const { data: existingStudent, error: fetchError } = await supabaseAdmin.from('students_cloud').select('id, student_code, class_id, status') // Select fields that can be merged
        .eq('school_id', schoolId).eq('student_code', studentCode).single();
        if (fetchError && fetchError.code !== 'PGRST116') {
          results.errors.push(`Database error checking student ${studentCode}: ${fetchError.message}`);
          continue;
        }
        if (existingStudent) {
          // Merge logic: update empty fields
          const updates = {};
          if (!existingStudent.class_id && classId) updates.class_id = classId;
          // Add other mergeable fields here
          if (Object.keys(updates).length > 0) {
            const { error: updateError } = await supabaseAdmin.from('students_cloud').update(updates).eq('id', existingStudent.id);
            if (updateError) results.errors.push(`Error merging student ${studentCode}: ${updateError.message}`);
            else results.merged++;
          } else {
            results.processed--;
          }
        } else {
          // Create new student
          const { error: createError } = await supabaseAdmin.from('students_cloud').insert({
            school_id: schoolId,
            student_code: studentCode,
            class_id: classId,
            status: isHeadteacher ? 'enrolled' : 'pending_approval',
          });
          if (createError) results.errors.push(`Error creating student ${studentCode}: ${createError.message}`);
          else results.created++;
        }
      }
    } else if (dataType === 'class') {
      for (const row of csvData){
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
        const { data: existingClass, error: fetchError } = await supabaseAdmin.from('classes').select('id, name, grade, section, room, schedule').eq('school_id', schoolId).eq('name', name).single();
        if (fetchError && fetchError.code !== 'PGRST116') {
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
            const { error: updateError } = await supabaseAdmin.from('classes').update(updates).eq('id', existingClass.id);
            if (updateError) results.errors.push(`Error merging class ${name}: ${updateError.message}`);
            else results.merged++;
          } else {
            results.processed--; // Not merged, not created, just processed
          }
        } else {
          // Create new class
          const { error: createError } = await supabaseAdmin.from('classes').insert({
            school_id: schoolId,
            name: name,
            grade: grade || null,
            section: section || null,
            room: room || null,
            schedule: schedule || null
          });
          if (createError) results.errors.push(`Error creating class ${name}: ${createError.message}`);
          else results.created++;
        }
      }
    } else {
      throw new Error(`Unsupported data type: ${dataType}`);
    }
    const message = `Import complete: ${results.created} created, ${results.merged} merged, ${results.errors.length} errors.`;
    return new Response(JSON.stringify({
      success: true,
      message,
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
