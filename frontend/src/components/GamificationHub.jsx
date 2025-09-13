import React, { useState } from 'react';
import { 
  Trophy, 
  Star, 
  Target, 
  Award, 
  TrendingUp, 
  Calendar,
  Users,
  BookOpen,
  Clock,
  Zap,
  Crown,
  Medal,
  Gift,
  Flame
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Progress } from './ui/progress';

const GamificationHub = () => {
  const [activeTab, setActiveTab] = useState('overview');

  // Mock user progress data
  const userStats = {
    totalPoints: 2450,
    level: 8,
    nextLevelPoints: 2800,
    streak: 15,
    rank: 3,
    totalUsers: 127
  };

  const achievements = [
    {
      id: 1,
      title: 'Perfect Week',
      description: 'Complete all tasks for 7 consecutive days',
      icon: Calendar,
      points: 500,
      earned: true,
      earnedDate: '2024-01-15',
      rarity: 'rare'
    },
    {
      id: 2,
      title: 'Data Master',
      description: 'Enter 100% accurate attendance data for a month',
      icon: Target,
      points: 750,
      earned: true,
      earnedDate: '2024-01-10',
      rarity: 'epic'
    },
    {
      id: 3,
      title: 'Team Leader',
      description: 'Help 10 colleagues complete their tasks',
      icon: Users,
      points: 300,
      earned: false,
      progress: 7,
      total: 10,
      rarity: 'common'
    },
    {
      id: 4,
      title: 'Report Wizard',
      description: 'Generate 50 comprehensive reports',
      icon: BookOpen,
      points: 400,
      earned: false,
      progress: 23,
      total: 50,
      rarity: 'uncommon'
    },
    {
      id: 5,
      title: 'Speed Demon',
      description: 'Complete daily tasks in under 30 minutes',
      icon: Zap,
      points: 200,
      earned: true,
      earnedDate: '2024-01-20',
      rarity: 'common'
    },
    {
      id: 6,
      title: 'Legendary Educator',
      description: 'Achieve 99% average attendance rate',
      icon: Crown,
      points: 1000,
      earned: false,
      progress: 94,
      total: 99,
      rarity: 'legendary'
    }
  ];

  const leaderboard = [
    { rank: 1, name: 'Dr. Sarah Johnson', points: 3250, level: 12, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=sarah', trend: 'up' },
    { rank: 2, name: 'Mr. John Smith', points: 2890, level: 10, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=john', trend: 'up' },
    { rank: 3, name: 'You', points: 2450, level: 8, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=user', trend: 'same', isCurrentUser: true },
    { rank: 4, name: 'Ms. Emily Davis', points: 2200, level: 8, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=emily', trend: 'down' },
    { rank: 5, name: 'Mr. David Wilson', points: 1950, level: 7, avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=david', trend: 'up' }
  ];

  const dailyChallenges = [
    {
      id: 1,
      title: 'Early Bird',
      description: 'Record attendance before 9:00 AM',
      points: 50,
      completed: true,
      icon: Clock
    },
    {
      id: 2,
      title: 'Perfect Records',
      description: 'Update all student records with 100% accuracy',
      points: 75,
      completed: false,
      progress: 80,
      icon: Target
    },
    {
      id: 3,
      title: 'Team Collaboration',
      description: 'Share insights with 3 colleagues',
      points: 40,
      completed: false,
      progress: 33,
      icon: Users
    }
  ];

  const getRarityColor = (rarity) => {
    switch (rarity) {
      case 'common': return 'text-gray-600 bg-gray-100';
      case 'uncommon': return 'text-green-600 bg-green-100';
      case 'rare': return 'text-blue-600 bg-blue-100';
      case 'epic': return 'text-purple-600 bg-purple-100';
      case 'legendary': return 'text-yellow-600 bg-yellow-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getRarityIcon = (rarity) => {
    switch (rarity) {
      case 'common': return Star;
      case 'uncommon': return Award;
      case 'rare': return Medal;
      case 'epic': return Trophy;
      case 'legendary': return Crown;
      default: return Star;
    }
  };

  const renderOverview = () => (
    <div className="space-y-6">
      {/* User Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="text-center">
          <CardContent className="p-6">
            <div className="flex items-center justify-center mb-3">
              <div className="p-3 bg-blue-100 rounded-full">
                <Star className="h-6 w-6 text-blue-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">{userStats.totalPoints.toLocaleString()}</h3>
            <p className="text-sm text-gray-600">Total Points</p>
          </CardContent>
        </Card>

        <Card className="text-center">
          <CardContent className="p-6">
            <div className="flex items-center justify-center mb-3">
              <div className="p-3 bg-purple-100 rounded-full">
                <TrendingUp className="h-6 w-6 text-purple-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">Level {userStats.level}</h3>
            <p className="text-sm text-gray-600">Current Level</p>
          </CardContent>
        </Card>

        <Card className="text-center">
          <CardContent className="p-6">
            <div className="flex items-center justify-center mb-3">
              <div className="p-3 bg-orange-100 rounded-full">
                <Flame className="h-6 w-6 text-orange-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">{userStats.streak}</h3>
            <p className="text-sm text-gray-600">Day Streak</p>
          </CardContent>
        </Card>

        <Card className="text-center">
          <CardContent className="p-6">
            <div className="flex items-center justify-center mb-3">
              <div className="p-3 bg-green-100 rounded-full">
                <Trophy className="h-6 w-6 text-green-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900">#{userStats.rank}</h3>
            <p className="text-sm text-gray-600">Rank</p>
          </CardContent>
        </Card>
      </div>

      {/* Level Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5" />
            <span>Level Progress</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="font-medium">Level {userStats.level}</span>
              <span className="font-medium">Level {userStats.level + 1}</span>
            </div>
            <Progress 
              value={(userStats.totalPoints / userStats.nextLevelPoints) * 100} 
              className="h-3"
            />
            <div className="flex justify-between text-sm text-gray-600">
              <span>{userStats.totalPoints} points</span>
              <span>{userStats.nextLevelPoints - userStats.totalPoints} points to next level</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Daily Challenges */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Target className="h-5 w-5" />
            <span>Daily Challenges</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {dailyChallenges.map((challenge) => {
              const Icon = challenge.icon;
              return (
                <div key={challenge.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className={`p-2 rounded-lg ${challenge.completed ? 'bg-green-100' : 'bg-gray-100'}`}>
                      <Icon className={`h-5 w-5 ${challenge.completed ? 'text-green-600' : 'text-gray-600'}`} />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">{challenge.title}</h4>
                      <p className="text-sm text-gray-600">{challenge.description}</p>
                      {challenge.progress && !challenge.completed && (
                        <div className="mt-2">
                          <Progress value={challenge.progress} className="h-2 w-32" />
                          <span className="text-xs text-gray-500">{challenge.progress}% complete</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant={challenge.completed ? "success" : "secondary"}>
                      {challenge.points} pts
                    </Badge>
                    {challenge.completed && (
                      <p className="text-xs text-green-600 mt-1">Completed!</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderAchievements = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {achievements.map((achievement) => {
        const Icon = achievement.icon;
        const RarityIcon = getRarityIcon(achievement.rarity);
        
        return (
          <Card key={achievement.id} className={`transition-all duration-200 hover:shadow-lg ${achievement.earned ? 'border-green-200 bg-green-50' : 'border-gray-200'}`}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className={`p-3 rounded-lg ${achievement.earned ? 'bg-green-100' : 'bg-gray-100'}`}>
                  <Icon className={`h-6 w-6 ${achievement.earned ? 'text-green-600' : 'text-gray-600'}`} />
                </div>
                <div className="flex items-center space-x-2">
                  <RarityIcon className="h-4 w-4" />
                  <Badge className={getRarityColor(achievement.rarity)}>
                    {achievement.rarity}
                  </Badge>
                </div>
              </div>
              
              <h3 className="font-semibold text-gray-900 mb-2">{achievement.title}</h3>
              <p className="text-sm text-gray-600 mb-4">{achievement.description}</p>
              
              {achievement.earned ? (
                <div className="space-y-2">
                  <Badge variant="success" className="w-full justify-center">
                    <Award className="h-3 w-3 mr-1" />
                    Earned {achievement.points} points
                  </Badge>
                  <p className="text-xs text-green-600 text-center">
                    Earned on {new Date(achievement.earnedDate).toLocaleDateString()}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {achievement.progress && (
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Progress</span>
                        <span>{achievement.progress}/{achievement.total}</span>
                      </div>
                      <Progress value={(achievement.progress / achievement.total) * 100} className="h-2" />
                    </div>
                  )}
                  <Badge variant="secondary" className="w-full justify-center">
                    {achievement.points} points
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );

  const renderLeaderboard = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Trophy className="h-5 w-5" />
          <span>School Leaderboard</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {leaderboard.map((user) => (
            <div 
              key={user.rank} 
              className={`flex items-center justify-between p-4 rounded-lg border ${user.isCurrentUser ? 'border-blue-200 bg-blue-50' : 'border-gray-200 bg-white'}`}
            >
              <div className="flex items-center space-x-4">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gray-100 font-bold text-gray-900">
                  {user.rank === 1 && <Crown className="h-4 w-4 text-yellow-500" />}
                  {user.rank === 2 && <Medal className="h-4 w-4 text-gray-400" />}
                  {user.rank === 3 && <Medal className="h-4 w-4 text-orange-400" />}
                  {user.rank > 3 && user.rank}
                </div>
                
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-10 h-10 rounded-full"
                />
                
                <div>
                  <h4 className={`font-medium ${user.isCurrentUser ? 'text-blue-900' : 'text-gray-900'}`}>
                    {user.name}
                  </h4>
                  <p className="text-sm text-gray-600">Level {user.level}</p>
                </div>
              </div>
              
              <div className="text-right">
                <p className="font-bold text-gray-900">{user.points.toLocaleString()} pts</p>
                <div className="flex items-center space-x-1">
                  {user.trend === 'up' && <TrendingUp className="h-3 w-3 text-green-500" />}
                  {user.trend === 'down' && <TrendingUp className="h-3 w-3 text-red-500 rotate-180" />}
                  <span className={`text-xs ${user.trend === 'up' ? 'text-green-500' : user.trend === 'down' ? 'text-red-500' : 'text-gray-500'}`}>
                    {user.trend === 'up' ? '+12' : user.trend === 'down' ? '-5' : '±0'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
        
        <div className="mt-6 text-center">
          <Button variant="outline">
            View Full Leaderboard
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  const renderRewards = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Gift className="h-5 w-5" />
            <span>Available Rewards</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { name: 'Coffee Voucher', cost: 500, description: 'Free coffee from school cafeteria', available: true },
              { name: 'Extra Day Off', cost: 2000, description: 'One additional personal day', available: false },
              { name: 'Parking Spot', cost: 1500, description: 'Reserved parking for one month', available: true },
              { name: 'Lunch Voucher', cost: 300, description: 'Free lunch for one week', available: true },
              { name: 'School Merchandise', cost: 800, description: 'School branded items', available: true },
              { name: 'Professional Development', cost: 3000, description: 'Conference attendance funding', available: false }
            ].map((reward, index) => (
              <Card key={index} className={`${reward.available ? 'border-green-200' : 'border-gray-200 opacity-50'}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-center mb-3">
                    <Gift className={`h-8 w-8 ${reward.available ? 'text-green-600' : 'text-gray-400'}`} />
                  </div>
                  <h4 className="font-medium text-center mb-2">{reward.name}</h4>
                  <p className="text-sm text-gray-600 text-center mb-3">{reward.description}</p>
                  <div className="text-center">
                    <Badge variant={reward.available ? "default" : "secondary"}>
                      {reward.cost} points
                    </Badge>
                    {reward.available && (
                      <Button size="sm" className="w-full mt-3" disabled={userStats.totalPoints < reward.cost}>
                        {userStats.totalPoints >= reward.cost ? 'Redeem' : 'Insufficient Points'}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const tabs = [
    { id: 'overview', label: 'Overview', icon: TrendingUp },
    { id: 'achievements', label: 'Achievements', icon: Award },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'rewards', label: 'Rewards', icon: Gift }
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'achievements':
        return renderAchievements();
      case 'leaderboard':
        return renderLeaderboard();
      case 'rewards':
        return renderRewards();
      default:
        return renderOverview();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Achievement Hub</h1>
          <p className="text-gray-600">Track your progress, earn rewards, and compete with colleagues</p>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content */}
        {renderTabContent()}
      </div>
    </div>
  );
};

export default GamificationHub;