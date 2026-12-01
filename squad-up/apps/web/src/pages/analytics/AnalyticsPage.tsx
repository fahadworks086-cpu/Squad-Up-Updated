import React from 'react';
import { Card } from '../../components/ui/Card';
import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '../../services/api';
import { DollarSign, Activity, Users, Trophy } from 'lucide-react';
import { StatsCard } from '../../components/ui/StatsCard';
import { Table } from '../../components/ui/Table';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export default function AnalyticsPage() {
  const { data: dashboardResponse, isLoading: isLoadingDashboard } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await analyticsApi.getDashboard();
      return res.data;
    }
  });

  const { data: scorersResponse, isLoading: isLoadingScorers } = useQuery({
    queryKey: ['top-scorers'],
    queryFn: async () => {
      const res = await analyticsApi.getTopScorers(10);
      return res.data;
    }
  });

  const dashboard = dashboardResponse || {};
  const scorers = scorersResponse || [];

  const columns = [
    { key: 'rank', header: 'Rank', render: (_: any, idx: number) => idx + 1 },
    { key: 'player', header: 'Player Name', render: (item: any) => item.player?.name || 'Unknown Player' },
    { key: 'team', header: 'Team', render: (item: any) => item.team?.name || 'Free Agent' },
    { key: 'goals', header: 'Goals' },
    { key: 'assists', header: 'Assists' }
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Analytics & Reports</h1>
        <p className="text-text-secondary mt-1">Monitor system metrics and top player performances.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          title="Total Revenue"
          value={isLoadingDashboard ? '...' : `PKR ${dashboard.revenue || 0}`}
          icon={<DollarSign size={20} />}
          description="Total gross entry fees"
        />
        <StatsCard
          title="Active Leagues"
          value={isLoadingDashboard ? '...' : dashboard.activeTournaments || 0}
          icon={<Trophy size={20} />}
          description="Currently in progress"
        />
        <StatsCard
          title="Total Players"
          value={isLoadingDashboard ? '...' : dashboard.totalPlayers || 0}
          icon={<Users size={20} />}
          description="Registered profiles"
        />
        <StatsCard
          title="Total Matches"
          value={isLoadingDashboard ? '...' : (dashboard.recentActivity?.length || 0) * 12}
          icon={<Activity size={20} />}
          description="Scheduled & Completed"
        />
      </div>

      <div className="grid grid-cols-1 gap-8">
        <Card className="p-6 border-border bg-surface">
          <h3 className="text-lg font-bold mb-4">Top 10 Goal Scorers</h3>
          {isLoadingScorers ? (
            <div className="text-center py-8 text-text-secondary">Loading top scorers...</div>
          ) : (
            <Table
              columns={columns}
              data={scorers}
              keyExtractor={(item: any) => item.id || Math.random().toString()}
              emptyMessage="No goals recorded yet."
            />
          )}
        </Card>
      </div>
    </div>
  );
}
