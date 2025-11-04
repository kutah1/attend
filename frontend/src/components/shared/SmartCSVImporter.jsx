import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Label } from '../ui/Label';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '../ui/Table';
import Papa from 'papaparse';
import { toast } from 'sonner';
import { supabase } from '../../utils/supabaseClient';
import useAuthStore from '../../stores/authStore';

const SmartCSVImporter = ({ open, onClose, dataType, onImportSuccess, onHybridImport }) => {
  const { schoolId } = useAuthStore();
  const [csvData, setCsvData] = useState([]);
  const [fileName, setFileName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setFileName(file.name);
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          setCsvData(results.data);
        },
        error: (error) => {
          toast.error(`Failed to parse CSV: ${error.message}`);
        }
      });
    }
  };

  const handleImport = async () => {
    if (csvData.length === 0) {
      toast.error('No data to import.');
      return;
    }

    setLoading(true);
    try {
      if (onHybridImport) {
        await onHybridImport(csvData); // CsvImportsTab will handle toasts, closing, and onImportSuccess
      } else {
        // Original cloud import logic
        const { data, error } = await supabase.functions.invoke('process-smart-import', {
          body: {
            schoolId: schoolId,
            dataType: dataType,
            csvData: csvData,
          },
        });

        if (error) {
          throw new Error(data?.error || error.message);
        }

        toast.success(data.message || 'Import completed successfully!');
        onImportSuccess();
        onClose();
      }
    } catch (error) {
      console.error('Smart CSV Import error:', error);
      toast.error(error.message || 'Failed to import data.');
    } finally {
      setLoading(false);
    }
  };

  const filteredCsvData = csvData.filter(row =>
    Object.values(row).some(value =>
      String(value).toLowerCase().includes(searchQuery.toLowerCase())
    )
  );

  const headers = csvData.length > 0 ? Object.keys(csvData[0]) : [];

  return (
    <Dialog.Root open={open} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-black/50 data-[state=open]:animate-overlayShow fixed inset-0" />
        <Dialog.Content className="data-[state=open]:animate-contentShow fixed top-[50%] left-[50%] max-h-[85vh] w-[90vw] max-w-[900px] translate-x-[-50%] translate-y-[-50%] rounded-[6px] bg-white p-[25px] shadow-[hsl(206_22%_7%_/_35%)_0px_10px_38px_-10px,_hsl(206_22%_7%_/_20%)_0px_10px_20px_-15px] focus:outline-none">
          <Dialog.Title className="text-mauve12 m-0 text-[17px] font-medium">Import {dataType === 'student' ? 'Students' : 'Teachers'}</Dialog.Title>
          <Dialog.Description className="text-mauve11 mt-[10px] mb-5 text-[15px] leading-normal">
            Upload a CSV file to import {dataType} data. Existing records will be merged.
          </Dialog.Description>

          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="csvFile" className="shrink-0">Choose CSV:</Label>
              <Input id="csvFile" type="file" accept=".csv" onChange={handleFileChange} />
              {fileName && <span className="text-sm text-gray-600">{fileName}</span>}
            </div>

            {csvData.length > 0 && (
              <div className="space-y-4">
                <Input
                  type="text"
                  placeholder="Search data..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full"
                />
                <div className="max-h-[300px] overflow-auto border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {headers.map(header => <TableHead key={header}>{header}</TableHead>)}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCsvData.map((row, rowIndex) => (
                        <TableRow key={rowIndex}>
                          {headers.map(header => <TableCell key={header}>{String(row[header])}</TableCell>)}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>

          <div className="mt-[25px] flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="button" onClick={handleImport} disabled={loading || csvData.length === 0}>
              {loading ? 'Importing...' : 'Import Data'}
            </Button>
          </div>

          <Dialog.Close asChild>
            <button
              className="text-violet11 hover:bg-violet4 focus:shadow-violet7 absolute top-[10px] right-[10px] inline-flex h-[25px] w-[25px] appearance-none items-center justify-center rounded-full focus:shadow-[0_0_0_2px] focus:outline-none"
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

export default SmartCSVImporter;
