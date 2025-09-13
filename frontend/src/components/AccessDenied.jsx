import React from 'react';
import { AlertTriangle, ArrowLeft, Home, Lock } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { useAuthStore } from '../store/authStore';

const AccessDenied = ({ requiredRole = 'admin', currentRole = 'user' }) => {
  const { logout } = useAuthStore();

  const handleGoBack = () => {
    window.history.back();
  };

  const handleGoHome = () => {
    window.location.href = '/';
  };

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-8 text-center">
          {/* Icon */}
          <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-6">
            <Lock className="h-8 w-8 text-red-600" />
          </div>

          {/* Error Content */}
          <div className="space-y-4">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-gray-900">Access Denied</h1>
              <p className="text-gray-600">
                You don't have permission to access this resource.
              </p>
            </div>

            {/* Role Information */}
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-center space-x-2 text-red-700">
                <AlertTriangle className="h-4 w-4" />
                <span className="font-medium">Insufficient Privileges</span>
              </div>
              <div className="text-sm text-red-600 space-y-1">
                <p><span className="font-medium">Required Role:</span> {requiredRole}</p>
                <p><span className="font-medium">Current Role:</span> {currentRole}</p>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-3 pt-4">
              <Button 
                onClick={handleGoBack}
                variant="outline"
                className="w-full"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Go Back
              </Button>
              
              <Button 
                onClick={handleGoHome}
                variant="default"
                className="w-full"
              >
                <Home className="h-4 w-4 mr-2" />
                Go to Homepage
              </Button>
              
              <Button 
                onClick={handleLogout}
                variant="destructive"
                className="w-full"
              >
                Logout & Switch Account
              </Button>
            </div>

            {/* Help Text */}
            <div className="pt-4 border-t border-gray-200">
              <p className="text-xs text-gray-500">
                If you believe this is an error, please contact your system administrator 
                or try logging in with a different account.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AccessDenied;