import React, { useState, useEffect } from 'react';
import { useStudents, useClasses } from '../../../hooks/useDexie';
import useAuthStore from '../../../stores/authStore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '../../../components/ui/Table';
import LocalCSVImporter from '../../../components/shared/LocalCSVImporter';
import { supabase } from '../../../utils/supabaseClient';
import { db } from '../../../db';


const StudentTab = () => {


  const { schoolId } = useAuthStore();


  const [cloudStudents, setCloudStudents] = useState([]);


  const [loading, setLoading] = useState(true);


  const [error, setError] = useState(null);


  const [searchQuery, setSearchQuery] = useState('');


        const [isImportModalOpen, setIsImportModalOpen] = useState(false);


        const [selectedStudent, setSelectedStudent] = useState(null);


        const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);


        const [isEditModalOpen, setIsEditModalOpen] = useState(false);


        const [studentToEdit, setStudentToEdit] = useState(null);


      


        useEffect(() => {


          const fetchCloudStudents = async () => {


            if (!schoolId) return;


            setLoading(true);


            setError(null);


            try {


              const { data, error } = await supabase


                .from('students_cloud')


                .select('id, student_code, class_id, status, enrolled_at, created_at, updated_at')


                .eq('school_id', schoolId);


      


                      if (error) throw error;


      


              


      


                      // Fetch PII from local db.students_local and merge


      


                      const studentsWithPII = await Promise.all(data.map(async (cloudStudent) => {


      


                        const localStudent = await db.students_local.where('student_code').equals(cloudStudent.student_code).first();


      


                        return {


      


                          ...cloudStudent,


      


                          first_name: localStudent?.first_name || 'N/A',


      


                          last_name: localStudent?.last_name || 'N/A',


      


                        };


      


                      }));


      


                      setCloudStudents(studentsWithPII);


      


                    } catch (err) {


              setError(err.message);


              console.error('Error fetching cloud students:', err);


            } finally {


              setLoading(false);


            }


          };


      


          fetchCloudStudents();


        }, [schoolId, isEditModalOpen]); // Re-fetch when edit modal closes


      


        const handleStudentClick = async (studentCode) => {


          try {


            const localStudent = await db.students_local.where('student_code').equals(studentCode).first();


            setSelectedStudent(localStudent);


            setIsDetailModalOpen(true);


          } catch (err) {


            console.error('Error fetching local student details:', err);


            // Optionally show a toast error


          }


        };


      


        const handleEditClick = async (studentId) => {


          try {


            const localStudent = await db.students_local.get(studentId);


            setStudentToEdit(localStudent);


            setIsEditModalOpen(true);


          } catch (err) {


            console.error('Error fetching local student for edit:', err);


          }


        };


      


        const handleSaveEdit = async (editedStudent) => {


          try {


            // Update local Dexie DB


            await db.students_local.put({ ...editedStudent, needs_sync: 1 });


            toast.success('Student updated locally. Syncing to cloud...');


            // The syncService will pick this up and push to Supabase


          } catch (err) {


            console.error('Error saving student locally:', err);


            toast.error('Failed to save student changes locally.');


          }


        };


      


        const filteredStudents = cloudStudents.filter(student =>


    (student.student_code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||


    (student.status || '').toLowerCase().includes(searchQuery.toLowerCase())


  );





  if (loading) return <div>Loading students...</div>;


  if (error) return <div>Error: {error}</div>;





  return (


    <Card>


      <CardHeader>


        <CardTitle>Student Management (Cloud Data)</CardTitle>


        <CardDescription>View and manage student profiles from the cloud.</CardDescription>


      </CardHeader>


      <CardContent className="space-y-4">


        <div className="flex justify-between items-center">


          <input


            type="text"


            placeholder="Search students..."


            value={searchQuery}


            onChange={(e) => setSearchQuery(e.target.value)}


            className="max-w-sm border border-slate-200 rounded-md px-3 py-2 text-sm"


          />


          <div className="space-x-2">


            <Button onClick={() => setIsImportModalOpen(true)}>Import Students (CSV)</Button>


            <Button>Add Student</Button>


          </div>


        </div>


        <Table>


          <TableHeader>


            <TableRow>


                            <TableHead>Student Code</TableHead>


                            <TableHead>First Name</TableHead>


                            <TableHead>Last Name</TableHead>


                            <TableHead>Class ID</TableHead>


                            <TableHead>Status</TableHead>


                            <TableHead>Enrolled At</TableHead>


                            <TableHead>Created At</TableHead>


                            <TableHead>Updated At</TableHead>


                            <TableHead className="text-right">Actions</TableHead>


                          </TableRow>


                        </TableHeader>


                        <TableBody>


                          {filteredStudents.length > 0 ? (


                            filteredStudents.map((student) => (


                              <TableRow key={student.id} onClick={() => handleStudentClick(student.student_code)} className="cursor-pointer hover:bg-gray-100">


                                <TableCell className="font-medium">{student.student_code}</TableCell>


                                <TableCell>{student.first_name}</TableCell>


                                <TableCell>{student.last_name}</TableCell>


                                <TableCell>{student.class_id}</TableCell>


                  <TableCell>{student.status}</TableCell>


                  <TableCell>{new Date(student.enrolled_at).toLocaleDateString()}</TableCell>


                  <TableCell>{new Date(student.created_at).toLocaleDateString()}</TableCell>


                  <TableCell>{new Date(student.updated_at).toLocaleDateString()}</TableCell>


                                                                        <TableCell className="text-right">


                                                                          <Button variant="ghost" size="sm" onClick={(e) => {


                                                                            e.stopPropagation(); // Prevent row click from triggering


                                                                            handleEditClick(student.id);


                                                                          }}>Edit</Button>


                                                                        </TableCell>


                                                                      </TableRow>


                                                                    ))


                                                                  ) : (


                                                                    <TableRow>


                                                                      <TableCell colSpan={7} className="text-center">


                                                                        No students found.


                                                                      </TableCell>


                                                                    </TableRow>


                                                                  )}


                                                                </TableBody>


                                                              </Table>


                                                            </CardContent>


                                                      


                                                            {isDetailModalOpen && selectedStudent && (


                                                              <StudentDetailModal


                                                                student={selectedStudent}


                                                                onClose={() => setIsDetailModalOpen(false)}


                                                              />


                                                            )}


                                                      


                                                            {isEditModalOpen && studentToEdit && (


                                                              <StudentEditModal


                                                                student={studentToEdit}


                                                                onClose={() => setIsEditModalOpen(false)}


                                                                onSave={handleSaveEdit}


                                                              />


                                                            )}


                                                      


                                                            <LocalCSVImporter


                                                              open={isImportModalOpen}


                                                              onClose={() => setIsImportModalOpen(false)}


                                                              dataType="student"


                                                              onImportSuccess={() => {


                                                                setIsImportModalOpen(false);


                                                                // Re-fetch cloud students after import to reflect changes


                                                                // This will be handled by the useEffect dependency on schoolId, but we can trigger it manually if needed.


                                                              }}


                                                            />


                                                          </Card>


                                                        );


                                                      };


                                                      


                                                      const StudentEditModal = ({ student, onClose, onSave }) => {


                                                        const [editedStudent, setEditedStudent] = useState(student);


                                                      


                                                        const handleChange = (e) => {


                                                          const { name, value } = e.target;


                                                          setEditedStudent(prev => ({ ...prev, [name]: value }));


                                                        };


                                                      


                                                        const handleSave = async () => {


                                                          await onSave(editedStudent);


                                                          onClose();


                                                        };


                                                      


                                                        if (!student) return null;


                                                      


                                                        return (


                                                          <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">


                                                            <div className="bg-white p-6 rounded-lg shadow-lg w-1/3">


                                                              <h2 className="text-xl font-bold mb-4">Edit Student Details</h2>


                                                              <div className="space-y-2">


                                                                <label className="block">Student Code:


                                                                  <input type="text" name="student_code" value={editedStudent.student_code} onChange={handleChange} className="border p-1 w-full" disabled />


                                                                </label>


                                                                <label className="block">First Name:


                                                                  <input type="text" name="first_name" value={editedStudent.first_name} onChange={handleChange} className="border p-1 w-full" />


                                                                </label>


                                                                <label className="block">Last Name:


                                                                  <input type="text" name="last_name" value={editedStudent.last_name} onChange={handleChange} className="border p-1 w-full" />


                                                                </label>


                                                                <label className="block">Class ID:


                                                                  <input type="text" name="class_id" value={editedStudent.class_id} onChange={handleChange} className="border p-1 w-full" />


                                                                </label>


                                                                <label className="block">Status:


                                                                  <input type="text" name="status" value={editedStudent.status} onChange={handleChange} className="border p-1 w-full" />


                                                                </label>


                                                              </div>


                                                              <div className="mt-4 flex justify-end space-x-2">


                                                                <Button variant="outline" onClick={onClose}>Cancel</Button>


                                                                <Button onClick={handleSave}>Save Changes</Button>


                                                              </div>


                                                            </div>


                                                          </div>


                                                        );


                                                      };


                                                      


                                                      const StudentDetailModal = ({ student, onClose }) => {


                                                        if (!student) return null;


                                                      


                                                        return (


                                                          <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">


                                                            <div className="bg-white p-6 rounded-lg shadow-lg w-1/3">


                                                              <h2 className="text-xl font-bold mb-4">Student Details</h2>


                                                              <p><strong>Student Code:</strong> {student.student_code}</p>


                                                              <p><strong>First Name:</strong> {student.first_name}</p>


                                                              <p><strong>Last Name:</strong> {student.last_name}</p>


                                                              <p><strong>Class ID:</strong> {student.class_id}</p>


                                                              <p><strong>Status:</strong> {student.status}</p>


                                                              <p><strong>Enrolled At:</strong> {new Date(student.enrolled_at).toLocaleDateString()}</p>


                                                              <p><strong>Created At:</strong> {new Date(student.created_at).toLocaleDateString()}</p>


                                                              <p><strong>Updated At:</strong> {new Date(student.updated_at).toLocaleDateString()}</p>


                                                              <div className="mt-4 flex justify-end">


                                                                <Button onClick={onClose}>Close</Button>


                                                              </div>


                                                            </div>


                                                          </div>


                                                        );


                                                      };


                                                      


                                                      export default StudentTab;
