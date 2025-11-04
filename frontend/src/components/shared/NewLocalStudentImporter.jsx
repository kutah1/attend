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

const NewLocalStudentImporter = ({ open, onClose, onImportSuccess }) => {
  const { schoolId } = useAuthStore();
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

          let processedCount = 0;
          let errorsEncountered = [];

          const allStudents = await db.students_local.where({ school_id: schoolId }).toArray();

          for (const row of results.data) {
            const { first_name, last_name, class_name } = row;

            if (!first_name || !last_name || !class_name) {
              errorsEncountered.push(`Skipping row due to missing required fields (first_name, last_name, or class_name): ${JSON.stringify(row)}`);
              continue;
            }

            const classRecord = await db.classes.where('name').equals(class_name).first();
            if (!classRecord) {
              errorsEncountered.push(`Skipping student ${first_name} ${last_name}: Class '${class_name}' not found.`);
              continue;
            }
            const classId = classRecord.id;

            const existingLocalStudent = allStudents.find(s => s.first_name === first_name && s.last_name === last_name);

            let studentId = existingLocalStudent?.id || uuidv4();
            let studentCode = existingLocalStudent?.student_code || uuidv4();

            const studentData = {
              id: studentId,
              school_id: schoolId,
              class_id: classId,
              student_code: studentCode,
              first_name: first_name,
              last_name: last_name,
              status: 'enrolled',
              enrolled_at: new Date().toISOString(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              needs_sync: 1,
            };

            try {
              await db.students_local.put(studentData);

              // Stage the new record for processing
              const user = useAuthStore.getState().user;
              const stagingRecord = {
                id: uuidv4(),
                school_id: schoolId,
                upload_timestamp: new Date().toISOString(),
                data_type: 'local_student',
                raw_data_json: JSON.stringify([studentData]),
                status: 'pending_sync',
                created_by: user?.profile?.teacher_code || 'system',
                needs_sync: 1,
                is_deleted: 0,
              };
              await db.import_staging_local.add(stagingRecord);

              processedCount++;
            } catch (err) {
              errorsEncountered.push(`Error processing student ${first_name} ${last_name}: ${err.message}`);
            }
          }

          if (errorsEncountered.length > 0) {
            toast.error(`Import finished with ${errorsEncountered.length} errors. Check console.`);
            console.error('Import Errors:', errorsEncountered);
          } else {
            toast.success(`Successfully imported ${processedCount} student records.`);
          }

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
          <Dialog.Title className="text-mauve12 m-0 text-[17px] font-medium">New Local Student Import</Dialog.Title>
          <Dialog.Description className="text-mauve11 mt-[10px] mb-5 text-[15px] leading-normal">
            Upload a CSV file to import students directly into your local database.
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

export default NewLocalStudentImporter;
