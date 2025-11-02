import React, { useState, useEffect } from 'react';
import useClassStore from '../../../stores/classStore';
import { syncClasses } from '../../../components/services/syncService';
import useAuthStore from '../../../stores/authStore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../ui/Card';
import { Button } from '../../ui/Button';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../ui/Table';
import { Input } from '../../ui/Input';
import { Label } from '../../ui/Label';
import * as Dialog from '@radix-ui/react-dialog';
import { toast } from 'sonner';
import { supabase } from '../../../utils/supabaseClient';
import LocalCSVImporter from '../../../components/shared/LocalCSVImporter';
import { incrementClassesCreated } from '../../../utils/usageCounterHelpers';


const ClassTab = () => {
  const { schoolId } = useAuthStore();
  const { classes } = useClassStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const cleanup = syncClasses(schoolId);
    return cleanup;
  }, [schoolId]);

  const filteredClasses = classes.filter(cls =>
    (cls.name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddClass = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('classes')
        .insert({ school_id: schoolId, name: newClassName })
        .select()
        .single();

      if (error) throw error;

      // Local update will happen via sync service
      toast.success(`Class '${newClassName}' added successfully!`);
      if (schoolId) {
        incrementClassesCreated(schoolId);
      }
      setNewClassName('');
      setIsAddModalOpen(false);
    } catch (error) {
      console.error('Error adding class:', error);
      toast.error(error.message || 'Failed to add class.');
    } finally {
      setLoading(false);
    }
  };

  const handleImportSuccess = () => {
    setIsImportModalOpen(false);
    // Trigger a sync after successful import to pull new data
    // The useClasses hook should automatically re-render with new data
    // if the sync service processes the import_staging_local entry.
    // No explicit re-fetch needed here unless there's a delay in sync.
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Class Management</CardTitle>
        <CardDescription>Create and manage classes for your school.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-between items-center">
          <Input
            type="text"
            placeholder="Search classes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-sm"
          />
          <div className="space-x-2">
            <Button onClick={() => setIsImportModalOpen(true)}>Import Classes (CSV)</Button>
            <Button onClick={() => setIsAddModalOpen(true)}>Add Class</Button>
          </div>
        </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Class Name</TableHead>
                        <TableHead>Grade</TableHead>
                        <TableHead>Section</TableHead>
                        <TableHead>Room</TableHead>
                        <TableHead>Schedule</TableHead>
                        <TableHead>Students</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredClasses.length > 0 ? (
                        filteredClasses.map((cls) => (
                          <TableRow key={cls.id}>
                            <TableCell className="font-medium">{cls.name}</TableCell>
                            <TableCell>{cls.grade || 'N/A'}</TableCell>
                            <TableCell>{cls.section || 'N/A'}</TableCell>
                            <TableCell>{cls.room || 'N/A'}</TableCell>
                            <TableCell>{cls.schedule || 'N/A'}</TableCell>
                            <TableCell>0</TableCell>{/* Placeholder for student count */}
                            <TableCell className="text-right">
                              <Button variant="ghost" size="sm">Edit</Button>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center">
                            No classes found.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>      </CardContent>

      <Dialog.Root open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="bg-black/50 data-[state=open]:animate-overlayShow fixed inset-0" />
          <Dialog.Content className="data-[state=open]:animate-contentShow fixed top-[50%] left-[50%] max-h-[85vh] w-[90vw] max-w-[450px] translate-x-[-50%] translate-y-[-50%] rounded-[6px] bg-white p-[25px] shadow-[hsl(206_22%_7%_/_35%)_0px_10px_38px_-10px,_hsl(206_22%_7%_/_20%)_0px_10px_20px_-15px] focus:outline-none">
            <Dialog.Title className="text-mauve12 m-0 text-[17px] font-medium">Add New Class</Dialog.Title>
            <Dialog.Description className="text-mauve11 mt-[10px] mb-5 text-[15px] leading-normal">
              Enter the name for your new class.
            </Dialog.Description>
            <form onSubmit={handleAddClass} className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="newClassName">Class Name</Label>
                <Input
                  id="newClassName"
                  type="text"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  required
                />
              </div>
              <div className="mt-[25px] flex justify-end">
                <Button type="submit" disabled={loading}>
                  {loading ? 'Adding...' : 'Add Class'}
                </Button>
              </div>
            </form>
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


    </Card>
  );
};

export default ClassTab;
