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

          let processedData = results.data;

          // If importing teacher data, ensure 'approved' status is explicitly false
          if (dataType === 'local_teacher_data') {
            processedData = results.data.map(teacher => ({
              ...teacher,
              approved: false,
            }));
          }

          const rawDataJson = JSON.stringify(processedData);
          const uploadTimestamp = new Date().toISOString();
          const createdBy = user?.profile?.teacher_code; // Use teacher_code from user profile

          if (!schoolId) {
            toast.error('School ID not found. Cannot perform local import.');
            setLoading(false);
            return;
          }

          const newRecordId = uuidv4();
          await db.import_staging_local.add({
            id: newRecordId,
            school_id: schoolId,
            upload_timestamp: uploadTimestamp,
            data_type: dataType, // e.g., 'student', 'class'
            raw_data_json: rawDataJson,
            status: 'pending_sync', // Set to pending_sync to trigger Edge Function
            error_details: null,
            created_by: createdBy,
            needs_sync: 1, // Mark for sync if applicable
            is_deleted: 0,
          });

          toast.success(`Local import for ${dataType} data staged. Syncing...`);
          onImportSuccess(); // This will trigger syncService.syncAll in CsvImportsTab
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
