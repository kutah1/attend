import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Divider
} from '@mui/material';
import {
  Person as PersonIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  Home as HomeIcon,
  School as SchoolIcon,
  CalendarToday as CalendarIcon,
  Class as ClassIcon,
  Subject as SubjectIcon
} from '@mui/icons-material';

const ProfileModal = ({ open, onClose, user, darkMode = false }) => {
  if (!user) return null;

  const InfoItem = ({ icon, label, value, darkMode }) => (
    <div className="flex items-center gap-3 mb-4">
      <span className="text-[#0cff41]">{icon}</span>
      <div>
        <Typography variant="caption" className={darkMode ? 'text-gray-400' : 'text-gray-500'}>
          {label}
        </Typography>
        <Typography variant="body1" className={darkMode ? 'text-white' : ''}>
          {value}
        </Typography>
      </div>
    </div>
  );

  return (
    <Dialog 
      open={open} 
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      className="m-4"
      PaperProps={{
        className: darkMode ? 'bg-gray-800' : ''
      }}
    >
      <DialogTitle className={`flex items-center gap-3 pb-2 border-b ${darkMode ? 'border-gray-600' : ''}`}>
        <PersonIcon className="text-[#0cff41]" />
        <div>
          <Typography variant="h6" className={`font-bold ${darkMode ? 'text-white' : ''}`}>
            {user.name || 'User'}
          </Typography>
          <Typography variant="subtitle2" className={darkMode ? 'text-gray-400' : 'text-gray-500'}>
            {user.profile?.title || user.role?.charAt(0).toUpperCase() + user.role?.slice(1) || 'User'}
          </Typography>
        </div>
      </DialogTitle>

      <DialogContent className="mt-4">
        <Box className="space-y-6">
          <div>
            <Typography variant="subtitle2" className={`font-semibold mb-3 ${darkMode ? 'text-white' : ''}`}>
              Contact Information
            </Typography>
            <InfoItem darkMode={darkMode} icon={<EmailIcon />} label="Email" value={user.email} />
            <InfoItem darkMode={darkMode} icon={<PhoneIcon />} label="Phone" value={user.profile?.phone || 'Not set'} />
            <InfoItem darkMode={darkMode} icon={<HomeIcon />} label="Address" value={user.profile?.address || 'Not set'} />
          </div>

          <Divider />

          <div>
            <Typography variant="subtitle2" className={`font-semibold mb-3 ${darkMode ? 'text-white' : ''}`}>
              School Information
            </Typography>
            <InfoItem darkMode={darkMode} icon={<SchoolIcon />} label="Role" value={user.profile?.title || user.role?.charAt(0).toUpperCase() + user.role?.slice(1) || 'User'} />
            <InfoItem darkMode={darkMode} icon={<CalendarIcon />} label="Join Date" value={user.profile?.joinDate ? new Date(user.profile.joinDate).toLocaleDateString() : 'Not set'} />
            {user.role === 'teacher' && (
              <>
                <InfoItem darkMode={darkMode} icon={<ClassIcon />} label="Class" value={user.profile?.class || 'Not assigned'} />
                <InfoItem darkMode={darkMode} icon={<SubjectIcon />} label="Subject" value={user.profile?.subject || 'Not assigned'} />
              </>
            )}
          </div>
        </Box>
      </DialogContent>

      <DialogActions className={`border-t p-4 ${darkMode ? 'border-gray-600' : ''}`}>
        <Button 
          onClick={onClose}
          variant="contained"
          className="bg-[#0cff41] hover:bg-[#0bdf39] text-white normal-case"
        >
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ProfileModal;