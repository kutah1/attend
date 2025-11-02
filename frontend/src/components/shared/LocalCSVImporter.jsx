import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Label } from '../ui/Label';
import { toast } from 'sonner';
import Papa from 'papaparse';
import { db } from '../../db';
import useAuthStore from '../../stores/authStore';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../../utils/supabaseClient';
import { incrementCsvExports, incrementClassesCreated, incrementTeachersCreated } from '../../utils/usageCounterHelpers';

const LocalCSVImporter = ({ open, onClose, dataType, onImportSuccess }) => {
  const { schoolId, user } = useAuthStore();
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleFileChange = (event) => {
    if (event.target.files && event.target.files[0]) {
      setFile(event.target.files[0]);
    }
  };

  const handleImport = async () => {
    if (!file) {
      toast.error('Please select a CSV file to import.');
      return;
    }

    setLoading(true);
    try {
      const text = await file.text();
      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        complete: async (results) => {
          if (results.errors.length) {
            console.error('CSV Parsing Errors:', results.errors);
            toast.error('Error parsing CSV. Check console for details.');
            setLoading(false);
            return;
          }

          const importerRole = user?.profile?.role; // Get role from auth store
          const isHeadteacher = importerRole === 'headteacher';
          const studentStatus = isHeadteacher ? 'enrolled' : 'pending_approval';

          let processedCount = 0;
          let errorsEncountered = [];

          for (const row of results.data) {
            if (dataType === 'student') {
              const { first_name, last_name, class_name } = row;

              if (!first_name || !last_name || !class_name) {
                errorsEncountered.push(`Skipping row due to missing required fields (first_name, last_name, or class_name): ${JSON.stringify(row)}`);
                continue;
              }

              // 1. Find class_id from local classes store
              const classRecord = await db.classes.where('name').equals(class_name).first();
              if (!classRecord) {
                errorsEncountered.push(`Skipping student ${first_name} ${last_name}: Class '${class_name}' not found.`);
                continue;
              }
              const classId = classRecord.id;

              // 2. Check for existing student in local db by first_name and last_name
              let existingLocalStudent = await db.students_local
                .where('[first_name+last_name]')
                .equals([first_name, last_name])
                .first();

              let studentId = existingLocalStudent?.id || uuidv4();
              let studentCode = existingLocalStudent?.student_code || uuidv4(); // Use UUID as student_code if new

              const studentData = {
                id: studentId,
                school_id: schoolId,
                class_id: classId,
                student_code: studentCode,
                first_name: first_name,
                last_name: last_name,
                status: studentStatus,
                enrolled_at: new Date().toISOString(),
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                needs_sync: 1, // Mark for sync to cloud
              };

              try {
                // Update/Insert into local Dexie DB
                await db.students_local.put(studentData);

                // Upsert to Supabase students_cloud
                const { error: supabaseError } = await supabase
                  .from('students_cloud')
                  .upsert({
                    id: studentData.id,
                    school_id: studentData.school_id,
                    class_id: studentData.class_id,
                    student_code: studentData.student_code,
                    status: studentData.status,
                    enrolled_at: studentData.enrolled_at,
                    created_at: studentData.created_at,
                    updated_at: studentData.updated_at,
                  }, { onConflict: 'student_code' }); // Conflict on student_code

                if (supabaseError) throw supabaseError;
                processedCount++;
              } catch (err) {
                errorsEncountered.push(`Error processing student ${first_name} ${last_name}: ${err.message}`);
              }
            } else if (dataType === 'class') {
              const { name, grade, section, room, schedule } = row;
              if (!name) {
                errorsEncountered.push(`Skipping row due to missing required field 'name': ${JSON.stringify(row)}`);
                continue;
              }

              let existingLocalClass = await db.classes.where('name').equals(name).first();
              let classId = existingLocalClass?.id || uuidv4();

              const classData = {
                id: classId,
                school_id: schoolId,
                name: name,
                grade: grade || null,
                section: section || null,
                room: room || null,
                schedule: schedule || null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                needs_sync: 1,
              };

              try {
                await db.classes.put(classData);
                const { error: supabaseError } = await supabase
                  .from('classes')
                  .upsert({
                    id: classData.id,
                    school_id: classData.school_id,
                    name: classData.name,
                    grade: classData.grade,
                    section: classData.section,
                    room: classData.room,
                    schedule: classData.schedule,
                    created_at: classData.created_at,
                    updated_at: classData.updated_at,
                  }, { onConflict: 'school_id,name' });

                if (supabaseError) throw supabaseError;
                processedCount++;
              } catch (err) {
                errorsEncountered.push(`Error processing class ${name}: ${err.message}`);
              }
            } else if (dataType === 'teacher') {
              const { first_name, last_name, email, teacher_code, department } = row;

              if (!first_name || !last_name || !teacher_code) {
                errorsEncountered.push(`Skipping row due to missing required fields (first_name, last_name, or teacher_code): ${JSON.stringify(row)}`);
                continue;
              }

              let existingLocalTeacher = await db.teachers_local
                .where('teacher_code')
                .equals(teacher_code)
                .first();

              let teacherId = existingLocalTeacher?.id || uuidv4();

              const teacherData = {
                id: teacherId,
                school_id: schoolId,
                teacher_code: teacher_code,
                first_name: first_name,
                last_name: last_name,
                email: email || null,
                role: 'teacher',
                approved: isHeadteacher, // Headteacher imports are approved, teachers are pending
                department: department || null,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                needs_sync: 1,
              };

              try {
                await db.teachers_local.put(teacherData);
                const { error: supabaseError } = await supabase
                  .from('teachers_cloud')
                  .upsert({
                    id: teacherData.id,
                    school_id: teacherData.school_id,
                    teacher_code: teacherData.teacher_code,
                    role: teacherData.role,
                    approved: teacherData.approved,
                    department: teacherData.department,
                    created_at: teacherData.created_at,
                    updated_at: teacherData.updated_at,
                  }, { onConflict: 'teacher_code' });

                if (supabaseError) throw supabaseError;
                processedCount++;
              } catch (err) {
                errorsEncountered.push(`Error processing teacher ${first_name} ${last_name}: ${err.message}`);
              }
            }
          }

          if (errorsEncountered.length > 0) {
            toast.error(`Import finished with ${errorsEncountered.length} errors. Check console.`);
            console.error('Import Errors:', errorsEncountered);
          } else {
            toast.success(`Successfully imported ${processedCount} ${dataType} records.`);
            if (schoolId) {
              incrementCsvExports(schoolId, processedCount); // Increment by number of processed records
              if (dataType === 'class') {
                incrementClassesCreated(schoolId, processedCount);
              } else if (dataType === 'teacher') {
                incrementTeachersCreated(schoolId, processedCount);
              }
            }
          }

          // Trigger syncs for relevant stores
          syncStudents(schoolId); // Assuming schoolId is passed to syncStudents
          // syncTeachers(schoolId); // If teachers are imported
          // syncClasses(schoolId); // If classes are imported

          onImportSuccess();
          onClose();
        },
        error: (err) => {
          console.error('PapaParse Error:', err);
          toast.error('Failed to parse CSV file.');
        },
      });
    } catch (error) {
      console.error('File read or import error:', error);
      toast.error('Failed to read file or initiate import.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-black/50 data-[state=open]:animate-overlayShow fixed inset-0" />
        <Dialog.Content className="data-[state=open]:animate-contentShow fixed top-[50%] left-[50%] max-h-[85vh] w-[90vw] max-w-[450px] translate-x-[-50%] translate-y-[-50%] rounded-[6px] bg-white p-[25px] shadow-[hsl(206_22%_7%_/_35%)_0px_10px_38px_-10px,_hsl(206_22%_7%_/_20%)_0px_10px_20px_-15px] focus:outline-none">
          <Dialog.Title className="text-mauve12 m-0 text-[17px] font-medium">Local CSV Import ({dataType})</Dialog.Title>
          <Dialog.Description className="text-mauve11 mt-[10px] mb-5 text-[15px] leading-normal">
            Upload a CSV file to import data directly into your local database.
          </Dialog.Description>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="csvFile">CSV File</Label>
              <Input id="csvFile" type="file" accept=".csv" onChange={handleFileChange} />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button onClick={handleImport} disabled={loading}>
              {loading ? 'Importing...' : 'Import Locally'}
            </Button>
          </div>
          <Dialog.Close asChild>
            <button
              className="text-mauve12 hover:bg-mauve4 focus:shadow-mauve7 absolute top-[10px] right-[10px] inline-flex h-[25px] w-[25px] appearance-none items-center justify-center rounded-full focus:shadow-[0_0_0_2px] focus:outline-none"
              aria-label="Close"
            >
              {/* Close Icon */}
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default LocalCSVImporter;
