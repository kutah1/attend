import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

import localGamificationService from '../services/localGamificationService';
import { toast } from 'sonner';

const ClassGamificationCharts = ({ classId }) => {
  const [chartData, setChartData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('month');

  useEffect(() => {
    const fetchChartData = async () => {
      if (classId) {
        try {
          setLoading(true);
          const response = await localGamificationService.getClassCharts(classId, period);
          setChartData(response);
        } catch {
          toast.error('Failed to load class charts.');
        } finally {
          setLoading(false);
        }
      }
    };

    fetchChartData();
  }, [classId, period]);

  if (loading) return <div className="text-center p-10">Loading charts...</div>;
  if (!chartData) return <div className="text-center p-10">No chart data available.</div>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Class Attendance Charts</CardTitle>
        <select value={period} onChange={(e) => setPeriod(e.target.value)} className="w-full max-w-xs px-3 py-2 mt-1 border border-gray-300 rounded-lg">
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
        </select>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData.daily_data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="present_count" fill="#82ca9d" name="Present" />
            <Bar dataKey="absent_count" fill="#8884d8" name="Absent" />
            <Bar dataKey="late_count" fill="#ffc658" name="Late" />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};

export default ClassGamificationCharts;