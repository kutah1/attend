
import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { useAuthStore } from '../../store/authStore';
import { toast } from 'sonner';
import { Check, AlertCircle, Lock, Unlock, TrendingUp, Zap, Clock, Shield, Database } from 'lucide-react';
import localAdminService from '../../services/localAdminService';
import localSchoolService from '../../services/localSchoolService';

const PlanManagement = () => {
  const [school, setSchool] = useState(null);
  const [planInfo, setPlanInfo] = useState(null);
  const [availablePlans, setAvailablePlans] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlansLoading, setIsPlansLoading] = useState(false);
  const [isPlanUpdating, setIsPlanUpdating] = useState(false);
  const { user } = useAuthStore();

  const fetchSchoolData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [schoolData, planData] = await Promise.all([
        localSchoolService.getSchoolById(user.school_id),
        localAdminService.getSchoolPlanInfo(user.school_id)
      ]);
      setSchool(schoolData);
      setPlanInfo(planData);
    } catch (error) {
      console.error('Error fetching school data:', error);
      toast.error('Failed to fetch school data: ' + (error.response?.data?.error || error.message));
    } finally {
      setIsLoading(false);
    }
  }, [user.school_id]);

  const fetchAvailablePlans = useCallback(async () => {
    setIsPlansLoading(true);
    try {
      const plans = await localAdminService.getAvailablePlans();
      setAvailablePlans(plans);
    } catch (error) {
      console.error('Error fetching available plans:', error);
      toast.error('Failed to fetch available plans: ' + (error.response?.data?.error || error.message));
    } finally {
      setIsPlansLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user?.school_id) {
      console.error('No school ID found in user object:', user);
      toast.error('You need to be associated with a school to manage plans');
      return;
    }
    fetchSchoolData();
    fetchAvailablePlans();
  }, [user, fetchSchoolData, fetchAvailablePlans]);

  const handleUpdatePlan = async (planCode) => {
    setIsPlanUpdating(true);
    try {
      await localAdminService.updateSchoolPlan(user.school_id, planCode);
      toast.success(`School plan updated successfully to ${planCode.toUpperCase()}!`);
      // Refresh data after update
      fetchSchoolData();
    } catch (error) {
      console.error('Error updating school plan:', error);
      toast.error('Failed to update school plan: ' + (error.response?.data?.error || error.message));
    } finally {
      setIsPlanUpdating(false);
    }
  };

  const getPlanFeatureIcon = (feature) => {
    const iconMap = {
      'basic_attendance': <Clock className="h-4 w-4 text-blue-500" />,
      'basic_reports': <TrendingUp className="h-4 w-4 text-green-500" />,
      'advanced_reports': <TrendingUp className="h-4 w-4 text-purple-500" />,
      'data_export': <Database className="h-4 w-4 text-amber-500" />,
      'gamification': <Zap className="h-4 w-4 text-yellow-500" />,
      'cloud_backup': <Database className="h-4 w-4 text-sky-500" />,
      'priority_support': <Shield className="h-4 w-4 text-red-500" />
    };
    
    return iconMap[feature] || <Check className="h-4 w-4 text-gray-500" />;
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-gray-600">Please log in to access plan management.</p>
        </div>
      </div>
    );
  }

  if (!user.school_id) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-gray-600">You need to be associated with a school to manage plans.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="text-blue-600 font-medium">Loading plan information...</p>
        </div>
      </div>
    );
  }

  if (!school || !planInfo) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <p className="text-red-600">Failed to load plan information.</p>
          <Button onClick={fetchSchoolData} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">School Plan Management</h1>
          <p className="text-sm text-gray-600 mt-1">Manage your school's subscription plan and monitor resource usage</p>
        </div>
        <Button onClick={fetchSchoolData} variant="outline" disabled={isLoading}>
          <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </Button>
      </div>

      {planInfo && (
        <Card className="overflow-hidden border-blue-100">
          <div className="bg-gradient-to-r from-blue-600 to-blue-800 p-6 text-white">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold">{school?.name || 'Your School'}</h2>
                <p className="text-blue-100">School ID: {school?.id}</p>
              </div>
              <div>
                <Badge className="bg-white text-blue-700 hover:bg-blue-50 uppercase font-bold px-4 py-1 text-sm">
                  {planInfo.current_plan} Plan
                </Badge>
              </div>
            </div>
          </div>
          
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h3 className="text-lg font-medium mb-4">Usage Statistics</h3>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm text-gray-600">Students</span>
                      <span className="text-sm font-semibold">
                        {planInfo.usage.students} / {planInfo.limits.max_students}
                        {planInfo.usage.students > planInfo.limits.max_students * 0.9 && 
                          <AlertCircle className="h-4 w-4 text-amber-500 inline ml-1" />
                        }
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-500 ${
                          planInfo.usage.students > planInfo.limits.max_students 
                            ? 'bg-red-500' 
                            : planInfo.usage.students > planInfo.limits.max_students * 0.9
                              ? 'bg-amber-500'
                              : 'bg-blue-500'
                        }`} 
                        style={{ width: `${Math.min(100, (planInfo.usage.students / planInfo.limits.max_students) * 100)}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm text-gray-600">Teachers</span>
                      <span className="text-sm font-semibold">
                        {planInfo.usage.teachers} / {planInfo.limits.max_teachers}
                        {planInfo.usage.teachers > planInfo.limits.max_teachers * 0.9 && 
                          <AlertCircle className="h-4 w-4 text-amber-500 inline ml-1" />
                        }
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-500 ${
                          planInfo.usage.teachers > planInfo.limits.max_teachers 
                            ? 'bg-red-500' 
                            : planInfo.usage.teachers > planInfo.limits.max_teachers * 0.9
                              ? 'bg-amber-500'
                              : 'bg-green-500'
                        }`} 
                        style={{ width: `${Math.min(100, (planInfo.usage.teachers / planInfo.limits.max_teachers) * 100)}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm text-gray-600">Classes</span>
                      <span className="text-sm font-semibold">
                        {planInfo.usage.classes} / {planInfo.limits.max_classes}
                        {planInfo.usage.classes > planInfo.limits.max_classes * 0.9 && 
                          <AlertCircle className="h-4 w-4 text-amber-500 inline ml-1" />
                        }
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-500 ${
                          planInfo.usage.classes > planInfo.limits.max_classes 
                            ? 'bg-red-500' 
                            : planInfo.usage.classes > planInfo.limits.max_classes * 0.9
                              ? 'bg-amber-500'
                              : 'bg-purple-500'
                        }`} 
                        style={{ width: `${Math.min(100, (planInfo.usage.classes / planInfo.limits.max_classes) * 100)}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                {planInfo.status.exceeded && (
                  <div className="mt-6 bg-red-50 border border-red-200 rounded-md p-4 text-red-700">
                    <div className="flex items-start">
                      <AlertCircle className="h-5 w-5 mr-2 mt-0.5 text-red-600" />
                      <div>
                        <h4 className="font-medium">Plan Limits Exceeded</h4>
                        <ul className="mt-1 text-sm list-disc list-inside">
                          {planInfo.status.warnings.map((warning, index) => (
                            <li key={index}>{warning}</li>
                          ))}
                        </ul>
                        <p className="mt-2 text-sm">Please consider upgrading your plan to avoid service restrictions.</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-lg font-medium mb-4">Available Features</h3>
                <div className="bg-gray-50 rounded-md p-4 border border-gray-200">
                  <ul className="space-y-3">
                    {planInfo.limits.features.map((feature) => (
                      <li key={feature} className="flex items-center">
                        {getPlanFeatureIcon(feature)}
                        <span className="ml-2 capitalize">{feature.replace(/_/g, ' ')}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Available Plans Section */}
      <div className="mt-8">
        <h2 className="text-xl font-bold mb-6">Available Plans</h2>
        
        {isPlansLoading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {availablePlans.map((plan) => {
              const isCurrentPlan = plan.plan_code === planInfo?.current_plan;
              return (
                <Card 
                  key={plan.plan_code} 
                  className={`overflow-hidden transition-all ${isCurrentPlan ? 'ring-2 ring-blue-500 transform scale-[1.02]' : 'hover:shadow-lg'}`}
                >
                  <div className={`p-6 ${isCurrentPlan ? 'bg-blue-600 text-white' : 'bg-gray-100'}`}>
                    <h3 className="text-xl font-bold">{plan.name}</h3>
                    <p className={`text-sm mt-1 ${isCurrentPlan ? 'text-blue-100' : 'text-gray-600'}`}>
                      {plan.description}
                    </p>
                  </div>
                  
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-600">Students</span>
                          <span className="font-medium">{plan.limits.max_students}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-600">Teachers</span>
                          <span className="font-medium">{plan.limits.max_teachers}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-600">Classes</span>
                          <span className="font-medium">{plan.limits.max_classes}</span>
                        </div>
                      </div>
                      
                      <div className="pt-4 border-t border-gray-200">
                        <h4 className="text-sm font-semibold mb-2">Features</h4>
                        <ul className="space-y-2">
                          {plan.limits.features.map((feature) => (
                            <li key={feature} className="flex items-center text-sm">
                              {getPlanFeatureIcon(feature)}
                              <span className="ml-2 capitalize">{feature.replace(/_/g, ' ')}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      
                      <div className="pt-4">
                        <Button 
                          onClick={() => handleUpdatePlan(plan.plan_code)} 
                          className="w-full"
                          variant={isCurrentPlan ? "outline" : "default"}
                          disabled={isCurrentPlan || isPlanUpdating}
                        >
                          {isPlanUpdating ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                              Updating...
                            </>
                          ) : isCurrentPlan ? (
                            <>
                              <Check className="h-4 w-4 mr-2" />
                              Current Plan
                            </>
                          ) : (
                            <>
                              <Unlock className="h-4 w-4 mr-2" />
                              Switch to {plan.name}
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default PlanManagement;
