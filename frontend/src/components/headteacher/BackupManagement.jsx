import React, { useState, useEffect } from 'react';
import { 
  Upload, Download, Cloud, CloudOff, RefreshCw, 
  AlertTriangle, CheckCircle, FileUp, FileDown, CloudRain
} from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/card';
import { Badge } from '../ui/badge';
import backupService from '../../services/backupService';
import classService from '../../services/classService';
import syncService from '../../services/syncService';
import { useAuthStore } from '../../store/authStore';
import { toast } from 'sonner';

const BackupManagement = () => {
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [syncStatus, setSyncStatus] = useState(null);
  const [isSyncLoading, setIsSyncLoading] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const { user } = useAuthStore();

  useEffect(() => {
    if (user?.school_id) {
      fetchClasses();
      checkSyncStatus();
    }
  }, [user]);

  const fetchClasses = async () => {
    setIsLoading(true);
    try {
      const classesData = await classService.getClassesBySchool(user.school_id);
      setClasses(classesData);
      if (classesData.length > 0) {
        setSelectedClass(classesData[0].id);
      }
    } catch (error) {
      toast.error('Failed to fetch classes.');
    } finally {
      setIsLoading(false);
    }
  };

  const checkSyncStatus = async () => {
    setIsSyncLoading(true);
    try {
      const status = await syncService.getSyncStatus();
      setSyncStatus(status);
    } catch (error) {
      console.error('Error checking sync status:', error);
      toast.error('Failed to check cloud sync status');
    } finally {
      setIsSyncLoading(false);
    }
  };

  const handlePushToCloud = async () => {
    setIsPushing(true);
    try {
      const result = await syncService.pushToCloud();
      if (result.success) {
        toast.success(`Successfully pushed ${result.synced} items to cloud`);
      } else {
        toast.warning(`Sync completed with ${result.failed || 0} failures. ${result.synced || 0} items synced successfully.`);
      }
      checkSyncStatus();
    } catch (error) {
      console.error('Error pushing to cloud:', error);
      toast.error('Failed to sync to cloud: ' + (error.response?.data?.error || error.message));
    } finally {
      setIsPushing(false);
    }
  };

  const handlePullFromCloud = async () => {
    setIsPulling(true);
    try {
      const result = await syncService.pullFromCloud();
      if (result.conflicts) {
        toast.warning(`Sync completed with ${result.conflicts} conflicts. They have been automatically resolved.`);
      } else {
        toast.success('Successfully pulled updates from cloud');
      }
      checkSyncStatus();
    } catch (error) {
      console.error('Error pulling from cloud:', error);
      toast.error('Failed to pull from cloud: ' + (error.response?.data?.error || error.message));
    } finally {
      setIsPulling(false);
    }
  };

  const handleFullSync = async () => {
    setIsPushing(true);
    setIsPulling(true);
    try {
      const result = await syncService.fullSync();
      if (result.success) {
        toast.success('Full synchronization completed successfully');
      } else {
        toast.warning('Full synchronization completed with some issues');
      }
      checkSyncStatus();
    } catch (error) {
      console.error('Error during full sync:', error);
      toast.error('Full sync failed: ' + (error.response?.data?.error || error.message));
    } finally {
      setIsPushing(false);
      setIsPulling(false);
    }
  };

  const handleGenerateBackup = async () => {
    setIsLoading(true);
    try {
      const blob = await backupService.generateCsvBackup(selectedClass);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `attendance_backup_${selectedClass}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      toast.success('Backup generated successfully!');
    } catch (error) {
      toast.error('Failed to generate backup.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = (event) => {
    setSelectedFile(event.target.files[0]);
  };

  const handleRestoreBackup = async () => {
    if (!selectedFile) {
      toast.error('Please select a CSV file to restore.');
      return;
    }

    setIsLoading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const csvContent = e.target.result;
        await backupService.restoreBackup({ csv: csvContent, school_id: user.school_id });
        toast.success('Backup restored successfully!');
      };
      reader.readAsText(selectedFile);
    } catch (error) {
      toast.error('Failed to restore backup.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Never';
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', { 
      dateStyle: 'medium', 
      timeStyle: 'short' 
    }).format(date);
  };

  const renderSyncStatus = () => {
    if (isSyncLoading) {
      return (
        <div className="flex justify-center items-center py-8">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      );
    }
    
    if (!syncStatus) {
      return (
        <div className="text-center py-8">
          <CloudOff className="h-12 w-12 mx-auto text-gray-400" />
          <p className="mt-4 text-gray-600">Unable to check cloud sync status</p>
          <Button onClick={checkSyncStatus} variant="outline" className="mt-4">
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </div>
      );
    }
    
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border">
          <div className="flex items-center">
            {syncStatus.cloud?.available ? (
              <Cloud className="h-6 w-6 text-blue-500 mr-3" />
            ) : (
              <CloudOff className="h-6 w-6 text-gray-400 mr-3" />
            )}
            <div>
              <p className="font-medium">Cloud Status</p>
              <p className="text-sm text-gray-500">
                Last checked: {formatDate(syncStatus.cloud?.last_checked)}
              </p>
            </div>
          </div>
          <Badge className={syncStatus.cloud?.available ? 'bg-green-500' : 'bg-red-500'}>
            {syncStatus.cloud?.available ? 'Connected' : 'Disconnected'}
          </Badge>
        </div>
        
        {syncStatus.pending_changes > 0 && (
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start">
              <AlertTriangle className="h-5 w-5 text-blue-500 mr-2 mt-0.5" />
              <div>
                <p className="font-medium text-blue-800">Pending Changes</p>
                <p className="text-sm text-blue-700 mt-1">
                  You have {syncStatus.pending_changes} local changes that haven't been synced to the cloud.
                </p>
              </div>
            </div>
          </div>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Button 
            onClick={handlePushToCloud}
            disabled={!syncStatus.cloud?.available || isPushing}
            className="flex items-center justify-center"
          >
            {isPushing ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Pushing...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Push to Cloud
              </>
            )}
          </Button>
          
          <Button 
            onClick={handlePullFromCloud}
            disabled={!syncStatus.cloud?.available || isPulling}
            variant="outline"
            className="flex items-center justify-center"
          >
            {isPulling ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                Pulling...
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" />
                Pull from Cloud
              </>
            )}
          </Button>
          
          <Button 
            onClick={handleFullSync}
            disabled={!syncStatus.cloud?.available || isPushing || isPulling}
            variant="secondary"
            className="flex items-center justify-center"
          >
            {(isPushing || isPulling) ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600 mr-2"></div>
                Syncing...
              </>
            ) : (
              <>
                <CloudRain className="h-4 w-4 mr-2" />
                Full Sync
              </>
            )}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Backup & Synchronization</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cloud Sync Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <CloudRain className="h-5 w-5 mr-2 text-blue-500" />
              Cloud Synchronization
            </CardTitle>
            <CardDescription>
              Synchronize your local data with the cloud for backup and cross-device access
            </CardDescription>
          </CardHeader>
          <CardContent>
            {renderSyncStatus()}
          </CardContent>
        </Card>
        
        {/* CSV Export Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <FileDown className="h-5 w-5 mr-2 text-green-500" />
              Generate CSV Backup
            </CardTitle>
            <CardDescription>
              Export attendance data as CSV for external use or backup
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
              <select 
                value={selectedClass} 
                onChange={(e) => setSelectedClass(e.target.value)} 
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                disabled={classes.length === 0}
              >
                {classes.length === 0 ? (
                  <option value="">No classes available</option>
                ) : (
                  classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)
                )}
              </select>
            </div>
            <Button 
              onClick={handleGenerateBackup} 
              disabled={isLoading || !selectedClass || classes.length === 0}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Generating...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Generate CSV Backup
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* CSV Import Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <FileUp className="h-5 w-5 mr-2 text-amber-500" />
            Restore from CSV
          </CardTitle>
          <CardDescription>
            Import attendance records from a CSV file
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <div className="flex items-start">
              <AlertTriangle className="h-5 w-5 text-amber-500 mr-2 mt-0.5" />
              <p className="text-sm text-gray-700">
                Importing data will merge with existing records. Duplicate records will be updated based on date and student code. 
                Make sure your CSV follows the correct format.
              </p>
            </div>
          </div>
          
          <div>
            <label htmlFor="csvFile" className="block text-sm font-medium text-gray-700 mb-1">
              Upload CSV File
            </label>
            <input 
              type="file" 
              id="csvFile" 
              accept=".csv" 
              onChange={handleFileChange} 
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            <p className="mt-1 text-xs text-gray-500">
              Expected format: DATE,STUDENT_CODE,STATUS,MARKED_BY,UPDATED_AT
            </p>
          </div>
          
          <Button 
            onClick={handleRestoreBackup} 
            disabled={isLoading || !selectedFile}
            variant="outline"
            className="w-full"
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                Restoring...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Restore from CSV
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default BackupManagement;