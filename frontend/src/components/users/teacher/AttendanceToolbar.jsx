import React, { useState } from 'react';
import { format } from 'date-fns';
import { Button } from '../../../components/ui/Button';
import { Card, CardContent } from '../../../components/ui/Card';
import LocalCSVImporter from '../../../components/shared/LocalCSVImporter';

const AttendanceToolbar = ({ selectedDate, onDateChange, onMarkAllPresent, onMarkAllAbsent, onSaveAttendance, isSaving, isSaved }) => {
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  return (
    <Card className="mb-4">
      <CardContent className="flex flex-col sm:flex-row justify-between items-center p-4 gap-4">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">Date: {format(selectedDate, 'PPP')}</h2>
          {/* Date picker functionality will be added here later */}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setIsImportModalOpen(true)} variant="outline" size="sm">
            Import Students (CSV)
          </Button>
          <Button onClick={onMarkAllPresent} variant="outline" size="sm">
            Mark All Present
          </Button>
          <Button onClick={onMarkAllAbsent} variant="outline" size="sm">
            Mark All Absent
          </Button>
          <Button onClick={onSaveAttendance} disabled={isSaving || isSaved} size="sm">
            {isSaving ? 'Saving...' : isSaved ? 'Saved' : 'Save Attendance'}
          </Button>
        </div>
      </CardContent>

      <LocalCSVImporter
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        dataType="student"
        onImportSuccess={() => {
          setIsImportModalOpen(false);
          // The useStudents hook in TeacherDashboard should automatically re-render with new data
          // if the sync service processes the import_staging_local entry.
          // No explicit re-fetch needed here unless there's a delay in sync.
        }}
      />
    </Card>
  );
};

export default AttendanceToolbar;
