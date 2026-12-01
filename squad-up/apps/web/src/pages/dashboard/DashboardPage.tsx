import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Users, 
  Trophy, 
  Shield, 
  UserSquare, 
  TrendingUp, 
  Clock, 
  Check, 
  X, 
  Receipt, 
  AlertCircle, 
  Phone, 
  Mail, 
  Search, 
  Filter, 
  CheckCircle2, 
  Crown, 
  UserCheck, 
  Sparkles, 
  Eye, 
  Edit3, 
  Copy, 
  MessageSquare, 
  ExternalLink,
  MapPin,
  Calendar,
  Zap,
  Activity,
  Award,
  CreditCard,
  Ban,
  RefreshCw
} from 'lucide-react';
import { StatsCard } from '../../components/ui/StatsCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { analyticsApi, tournamentsApi, playersApi, chatApi } from '../../services/api';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { formatCurrency } from '../../lib/utils';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { triggerHaptic } from '../../lib/native';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { addToast } = useUIStore();
  const queryClient = useQueryClient();

  // Active dashboard tab
  const [activeTab, setActiveTab] = useState<'overview' | 'players' | 'registrations'>('overview');

  // Receipt Modal state
  const [viewReceiptUrl, setViewReceiptUrl] = useState<string | null>(null);

  // Player Detail Passport Modal state
  const [selectedPlayerForDetail, setSelectedPlayerForDetail] = useState<any | null>(null);

  // Player Edit Role/Status Modal state
  const [editingPlayer, setEditingPlayer] = useState<any | null>(null);
  const [editRole, setEditRole] = useState<string>('PLAYER');
  const [editIsSuspended, setEditIsSuspended] = useState<boolean>(false);

  // Players search & filters
  const [playerSearchQuery, setPlayerSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('ALL');
  const [selectedPositionFilter, setSelectedPositionFilter] = useState('ALL');
  const [selectedCityFilter, setSelectedCityFilter] = useState('ALL');
  const [selectedVerificationFilter, setSelectedVerificationFilter] = useState<'ALL' | 'VERIFIED' | 'UNVERIFIED'>('ALL');

  // 1. Fetch Analytics / Dashboard Overview
  const { data: response, isLoading: isLoadingStats } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await analyticsApi.getDashboard();
      return res.data;
    }
  });

  const stats = response || {
    totalCommunities: 0,
    totalTournaments: 0,
    totalTeams: 0,
    totalPlayers: 0,
    revenue: 0,
    pendingRegistrationsCount: 0,
    pendingRegistrations: [],
    recentActivity: []
  };

  // 2. Fetch All Players / Users with Complete Data
  const { data: playersResponse, isLoading: isLoadingPlayers, refetch: refetchPlayers } = useQuery({
    queryKey: ['admin-players-directory'],
    queryFn: async () => {
      const res: any = await playersApi.getAll(1, 250);
      return res.data || res.data?.data || res || [];
    }
  });

  const rawPlayersList: any[] = Array.isArray(playersResponse) 
    ? playersResponse 
    : (playersResponse?.data || []);

  // Filtered players list
  const filteredPlayers = useMemo(() => {
    return rawPlayersList.filter((p: any) => {
      // Role filter
      if (selectedRoleFilter !== 'ALL' && p.role !== selectedRoleFilter) {
        return false;
      }
      // Position filter
      if (selectedPositionFilter !== 'ALL' && p.position !== selectedPositionFilter) {
        return false;
      }
      // City filter
      if (selectedCityFilter !== 'ALL' && p.city?.toLowerCase() !== selectedCityFilter.toLowerCase()) {
        return false;
      }
      // Verification filter
      if (selectedVerificationFilter === 'VERIFIED' && !p.isVerified) {
        return false;
      }
      if (selectedVerificationFilter === 'UNVERIFIED' && p.isVerified) {
        return false;
      }
      // Search query
      if (playerSearchQuery.trim()) {
        const q = playerSearchQuery.toLowerCase();
        const matchName = p.name?.toLowerCase().includes(q);
        const matchEmail = p.email?.toLowerCase().includes(q);
        const matchPhone = p.phone?.toLowerCase().includes(q);
        const matchCity = p.city?.toLowerCase().includes(q);
        const matchTeam = p.team?.name?.toLowerCase().includes(q);
        const matchId = p.id?.toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchPhone && !matchCity && !matchTeam && !matchId) {
          return false;
        }
      }
      return true;
    });
  }, [rawPlayersList, playerSearchQuery, selectedRoleFilter, selectedPositionFilter, selectedCityFilter, selectedVerificationFilter]);

  // Mutations for Tournament Registrations
  const confirmMutation = useMutation({
    mutationFn: ({ tournamentId, teamId }: { tournamentId: string; teamId: string }) =>
      tournamentsApi.confirmRegistration(tournamentId, teamId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      addToast({ type: 'success', title: 'Squad registration confirmed!' });
    },
    onError: (err: any) => {
      addToast({ type: 'error', title: err.response?.data?.message || 'Failed to confirm registration' });
    }
  });

  const rejectMutation = useMutation({
    mutationFn: ({ tournamentId, teamId }: { tournamentId: string; teamId: string }) =>
      tournamentsApi.rejectRegistration(tournamentId, teamId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      addToast({ type: 'success', title: 'Squad registration rejected' });
    },
    onError: (err: any) => {
      addToast({ type: 'error', title: err.response?.data?.message || 'Failed to reject registration' });
    }
  });

  // Toggle Player Verification Mutation
  const toggleVerifyMutation = useMutation({
    mutationFn: (playerId: string) => playersApi.toggleVerify(playerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-players-directory'] });
      queryClient.invalidateQueries({ queryKey: ['players'] });
      triggerHaptic('success');
      addToast({ type: 'success', title: 'Player verification status updated!' });
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to update verification status' });
    }
  });

  // Admin Update Player Role & Status Mutation
  const adminUpdateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => playersApi.adminUpdate(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-players-directory'] });
      setEditingPlayer(null);
      triggerHaptic('medium');
      addToast({ type: 'success', title: 'User role & status updated successfully!' });
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to update user' });
    }
  });

  const handleStartDM = async (playerId: string) => {
    triggerHaptic('medium');
    try {
      const res: any = await chatApi.getOrCreateDirect(playerId);
      const convoId = res.data?.conversation?.id;
      if (convoId) {
        navigate(`/inbox?conversationId=${convoId}`);
      } else {
        navigate('/inbox');
      }
    } catch (err) {
      console.error('Failed to start chat:', err);
      navigate('/inbox');
    }
  };

  const handleCopy = (text: string, label: string) => {
    try {
      navigator.clipboard.writeText(text);
      triggerHaptic('light');
      addToast({ type: 'info', title: `📋 Copied ${label} to clipboard` });
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  // Revenue data for chart
  const revenueData = [
    { name: 'Jan', amount: 0 },
    { name: 'Feb', amount: 0 },
    { name: 'Mar', amount: 0 },
    { name: 'Apr', amount: stats.revenue * 0.3 },
    { name: 'May', amount: stats.revenue * 0.7 },
    { name: 'Jun', amount: stats.revenue },
  ];

  const pendingList = stats.pendingRegistrations || [];

  return (
    <div className="space-y-6 sm:space-y-8 max-w-7xl mx-auto w-full min-w-0 pb-16">
      {/* ========================================================================= */}
      {/* 1. ADMIN HEADER & NAVIGATION TABS */}
      {/* ========================================================================= */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-surface border border-border/80 p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-lg">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent/10 border border-accent/30 text-accent text-[11px] font-bold tracking-wide mb-1.5">
            <Crown size={12} />
            <span>SquadUp Super Admin Console</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight">
            Admin Operations Hub
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-0.5">
            Manage athlete passports, club affiliations, user directory, and tournament registrations.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex w-full md:w-auto bg-background p-1 rounded-xl sm:rounded-2xl border border-border">
          <button
            onClick={() => {
              triggerHaptic('light');
              setActiveTab('overview');
            }}
            className={`flex-1 md:flex-initial px-3.5 py-2 rounded-lg sm:rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'overview'
                ? 'bg-accent text-background shadow-md'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <TrendingUp size={13} />
            <span>Overview</span>
          </button>

          <button
            onClick={() => {
              triggerHaptic('light');
              setActiveTab('players');
            }}
            className={`flex-1 md:flex-initial px-3.5 py-2 rounded-lg sm:rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'players'
                ? 'bg-accent text-background shadow-md'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Users size={13} />
            <span>Players & Users ({rawPlayersList.length})</span>
          </button>

          <button
            onClick={() => {
              triggerHaptic('light');
              setActiveTab('registrations');
            }}
            className={`flex-1 md:flex-initial px-3.5 py-2 rounded-lg sm:rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'registrations'
                ? 'bg-accent text-background shadow-md'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Clock size={13} />
            <span>Pending ({pendingList.length})</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. OVERVIEW TAB CONTENT */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6 sm:space-y-8 animate-fade-in">
          {/* Key Metric Stats Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            <StatsCard
              title="Total Communities"
              value={isLoadingStats ? '...' : stats.totalCommunities}
              description="Active cities & clubs"
              icon={<Users className="text-accent" size={20} />}
            />
            <StatsCard
              title="Registered Users"
              value={isLoadingPlayers ? '...' : rawPlayersList.length || stats.totalPlayers}
              description="Athletes & captains"
              icon={<UserSquare className="text-accent" size={20} />}
            />
            <StatsCard
              title="Approved Teams"
              value={isLoadingStats ? '...' : stats.totalTeams}
              description="Club & tournament squads"
              icon={<Shield className="text-accent" size={20} />}
            />
            <StatsCard
              title="Pending Requests"
              value={isLoadingStats ? '...' : stats.pendingRegistrationsCount || pendingList.length}
              description="Awaiting review"
              icon={<Clock className="text-warning" size={20} />}
            />
          </div>

          {/* Revenue Chart & Audit Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
            <Card className="lg:col-span-2 p-5 sm:p-6 border-border bg-surface">
              <h3 className="text-base sm:text-lg font-bold mb-4 flex items-center gap-2">
                <TrendingUp size={18} className="text-accent" /> Revenue Performance (PKR)
              </h3>
              <div className="h-64 flex items-center justify-center text-text-secondary rounded-lg">
                {isLoadingStats ? (
                  <span>Loading revenue data...</span>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={revenueData}>
                      <XAxis dataKey="name" stroke="#8B949E" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#8B949E" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(val) => `Rs ${val / 1000}k`} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#161B22', borderColor: '#30363D', color: '#FFFFFF', borderRadius: '8px' }}
                        itemStyle={{ color: '#00FF66' }}
                        formatter={(value: number) => [formatCurrency(value), 'Revenue']}
                      />
                      <Line type="monotone" dataKey="amount" stroke="#00FF66" strokeWidth={3} dot={{ r: 4, fill: '#0D1117', stroke: '#00FF66', strokeWidth: 2 }} activeDot={{ r: 6, fill: '#00FF66' }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card className="p-5 sm:p-6 border-border bg-surface flex flex-col justify-between overflow-hidden">
              <div>
                <h3 className="text-base sm:text-lg font-bold mb-4 flex items-center gap-2">
                  <Activity size={18} className="text-accent" /> Recent Audit Activity
                </h3>
                <div className="space-y-3.5 overflow-y-auto max-h-64 pr-1 custom-scrollbar">
                  {isLoadingStats ? (
                    <div className="text-xs text-text-secondary">Loading activity...</div>
                  ) : stats.recentActivity?.length > 0 ? (
                    stats.recentActivity.map((activity: any, index: number) => (
                      <div key={index} className="flex gap-2.5 text-xs">
                        <div className="w-2 h-2 mt-1 rounded-full bg-accent flex-shrink-0" />
                        <div>
                          <p className="font-semibold text-text-primary">{activity.title}</p>
                          <p className="text-text-secondary text-[11px]">{activity.description}</p>
                          <span className="text-[9px] text-text-secondary/60 mt-0.5 block">{new Date(activity.timestamp).toLocaleString()}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-text-secondary">No recent activity recorded</div>
                  )}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. PLAYERS & COMPLETE USERS DIRECTORY TAB */}
      {/* ========================================================================= */}
      {activeTab === 'players' && (
        <div className="space-y-5 animate-fade-in">
          {/* Top Filter & Search Console */}
          <div className="bg-surface border border-border p-4 sm:p-5 rounded-2xl sm:rounded-3xl shadow-md space-y-3.5">
            <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
              {/* Search Bar */}
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
                <input
                  type="text"
                  value={playerSearchQuery}
                  onChange={(e) => setPlayerSearchQuery(e.target.value)}
                  placeholder="Search user by name, email, phone, city, team or ID..."
                  className="w-full bg-background border border-border/80 rounded-xl sm:rounded-2xl pl-10 pr-8 py-2.5 text-xs sm:text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
                />
                {playerSearchQuery && (
                  <button
                    onClick={() => setPlayerSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Refresh Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  triggerHaptic('light');
                  refetchPlayers();
                  addToast({ type: 'info', title: 'User list refreshed' });
                }}
                className="h-10 text-xs flex items-center gap-1.5 self-end md:self-auto"
              >
                <RefreshCw size={13} />
                <span>Refresh</span>
              </Button>
            </div>

            {/* Filter Pills Bar */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-border/50 text-xs">
              {/* Role Filter */}
              <select
                value={selectedRoleFilter}
                onChange={(e) => setSelectedRoleFilter(e.target.value)}
                className="bg-background border border-border rounded-xl px-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
              >
                <option value="ALL">All Roles</option>
                <option value="PLAYER">Players Only</option>
                <option value="CAPTAIN">Captains Only</option>
                <option value="ADMIN">Admins</option>
                <option value="SUPER_ADMIN">Super Admins</option>
                <option value="REFEREE">Referees</option>
              </select>

              {/* Position Filter */}
              <select
                value={selectedPositionFilter}
                onChange={(e) => setSelectedPositionFilter(e.target.value)}
                className="bg-background border border-border rounded-xl px-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
              >
                <option value="ALL">All Positions</option>
                <option value="PIVOT">Pivot</option>
                <option value="ALA">Ala / Winger</option>
                <option value="FIXO">Fixo / Defender</option>
                <option value="GOALKEEPER">Goalkeeper</option>
                <option value="FORWARD">Forward</option>
                <option value="MIDFIELDER">Midfielder</option>
                <option value="DEFENDER">Defender</option>
              </select>

              {/* City Filter */}
              <select
                value={selectedCityFilter}
                onChange={(e) => setSelectedCityFilter(e.target.value)}
                className="bg-background border border-border rounded-xl px-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
              >
                <option value="ALL">All Cities</option>
                <option value="Lahore">Lahore</option>
                <option value="Karachi">Karachi</option>
                <option value="Islamabad">Islamabad</option>
                <option value="Rawalpindi">Rawalpindi</option>
                <option value="Faisalabad">Faisalabad</option>
              </select>

              {/* Verification Filter */}
              <select
                value={selectedVerificationFilter}
                onChange={(e: any) => setSelectedVerificationFilter(e.target.value)}
                className="bg-background border border-border rounded-xl px-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent"
              >
                <option value="ALL">All Verification States</option>
                <option value="VERIFIED">Verified Athletes Only</option>
                <option value="UNVERIFIED">Unverified Users Only</option>
              </select>
            </div>
          </div>

          {/* User Count Summary */}
          <div className="flex justify-between items-center px-1 text-xs text-text-secondary">
            <span>Showing <strong className="text-text-primary">{filteredPlayers.length}</strong> of {rawPlayersList.length} total platform users</span>
            <span className="text-[11px] font-mono text-accent">Tap any row or card for full dossier</span>
          </div>

          {/* Users Table / Grid */}
          {isLoadingPlayers ? (
            <div className="p-16 text-center text-xs text-text-secondary space-y-2 bg-surface rounded-2xl border border-border">
              <div className="w-8 h-8 border-3 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
              <p>Loading complete user directory...</p>
            </div>
          ) : filteredPlayers.length === 0 ? (
            <div className="p-12 text-center bg-surface rounded-2xl border border-border space-y-2">
              <Users size={32} className="mx-auto text-text-secondary opacity-50" />
              <h4 className="text-sm font-bold text-text-primary">No Users Found</h4>
              <p className="text-xs text-text-secondary">No users match your selected filters and search query.</p>
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-2xl sm:rounded-3xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-surface-elevated/70 border-b border-border/80 text-[11px] font-mono uppercase tracking-wider text-text-secondary">
                      <th className="py-3.5 px-4">User & Identity</th>
                      <th className="py-3.5 px-4">Contact Info</th>
                      <th className="py-3.5 px-4">Role & Status</th>
                      <th className="py-3.5 px-4">Athletic Passport</th>
                      <th className="py-3.5 px-4">Team & Clubs</th>
                      <th className="py-3.5 px-4 text-center">Match Stats</th>
                      <th className="py-3.5 px-4 text-right">Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {filteredPlayers.map((player: any) => {
                      const joinDate = player.createdAt ? new Date(player.createdAt).toLocaleDateString() : '—';

                      return (
                        <tr
                          key={player.id}
                          className="hover:bg-surface-elevated/50 transition-colors group"
                        >
                          {/* 1. User & Identity */}
                          <td className="py-3 px-4 min-w-[200px]">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-surface-elevated border border-accent/40 flex items-center justify-center text-accent font-extrabold text-xs overflow-hidden flex-shrink-0">
                                {player.photo ? (
                                  <img src={player.photo} alt={player.name} className="w-full h-full object-cover" />
                                ) : (
                                  <span>{player.name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}</span>
                                )}
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <h4 className="font-bold text-text-primary text-xs truncate max-w-[140px] group-hover:text-accent transition-colors">
                                    {player.name}
                                  </h4>
                                  {player.isVerified && (
                                    <span title="Verified Athlete" className="flex-shrink-0">
                                      <CheckCircle2 size={12} className="text-accent" />
                                    </span>
                                  )}
                                  {player.isSuspended && (
                                    <span className="px-1 py-0.2 rounded bg-danger/20 text-danger text-[9px] font-bold">
                                      Suspended
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1 text-[10px] text-text-secondary mt-0.5 font-mono truncate">
                                  <span>ID: {player.id.substring(0, 8)}...</span>
                                  <button
                                    onClick={() => handleCopy(player.id, 'User ID')}
                                    className="hover:text-accent p-0.5"
                                    title="Copy full User ID"
                                  >
                                    <Copy size={9} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* 2. Contact Info */}
                          <td className="py-3 px-4 min-w-[170px]">
                            <div className="space-y-0.5 text-[11px]">
                              <div className="flex items-center gap-1 text-text-primary truncate">
                                <Mail size={11} className="text-text-secondary flex-shrink-0" />
                                <span className="truncate">{player.email || 'No email provided'}</span>
                              </div>
                              <div className="flex items-center gap-1 text-text-secondary font-mono text-[10px]">
                                <Phone size={10} className="text-accent flex-shrink-0" />
                                <span>{player.phone || 'No phone'}</span>
                              </div>
                              <div className="flex items-center gap-1 text-[10px] text-text-secondary">
                                <MapPin size={10} className="text-text-secondary flex-shrink-0" />
                                <span>{player.city || 'Lahore'}, {player.country || 'Pakistan'}</span>
                              </div>
                            </div>
                          </td>

                          {/* 3. Role & Status */}
                          <td className="py-3 px-4 min-w-[120px]">
                            <div className="space-y-1">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-1 ${
                                player.role === 'SUPER_ADMIN'
                                  ? 'bg-danger/20 border border-danger/40 text-danger'
                                  : player.role === 'ADMIN'
                                  ? 'bg-warning/20 border border-warning/40 text-warning'
                                  : player.role === 'CAPTAIN'
                                  ? 'bg-accent/20 border border-accent/40 text-accent'
                                  : 'bg-surface-elevated border border-border text-text-secondary'
                              }`}>
                                {player.role === 'CAPTAIN' && <Crown size={9} />}
                                <span>{player.role}</span>
                              </span>
                              <span className="text-[10px] text-text-secondary/70 block">Joined {joinDate}</span>
                            </div>
                          </td>

                          {/* 4. Athletic Passport */}
                          <td className="py-3 px-4 min-w-[140px]">
                            <div className="text-[11px] space-y-0.5">
                              <span className="font-bold text-accent block">
                                #{player.jerseyNumber || 10} • {player.position || 'PIVOT'}
                              </span>
                              <span className="text-[10px] text-text-secondary block">
                                {player.height ? `${player.height} cm` : '—'} • {player.weight ? `${player.weight} kg` : '—'} • {player.preferredFoot || 'Right'}
                              </span>
                            </div>
                          </td>

                          {/* 5. Team & Clubs */}
                          <td className="py-3 px-4 min-w-[150px]">
                            <div className="space-y-1">
                              {player.team ? (
                                <div className="flex items-center gap-1.5 font-bold text-text-primary truncate">
                                  <Shield size={11} className="text-accent flex-shrink-0" />
                                  <span className="truncate">{player.team.name}</span>
                                </div>
                              ) : (
                                <span className="text-text-secondary text-[11px] italic">Free Agent (No Team)</span>
                              )}

                              {player.clubs?.length > 0 && (
                                <div className="text-[10px] text-accent/80 font-mono truncate">
                                  {player.clubs.length} Club Member
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 6. Career Match Stats */}
                          <td className="py-3 px-4 text-center min-w-[120px]">
                            <div className="inline-grid grid-cols-3 gap-1.5 text-center font-mono text-[10px] bg-background/80 p-1.5 rounded-xl border border-border/60">
                              <div>
                                <span className="text-accent font-black block">{player.stats?.goals || 0}</span>
                                <span className="text-[8px] text-text-secondary">GOALS</span>
                              </div>
                              <div>
                                <span className="text-text-primary font-black block">{player.stats?.assists || 0}</span>
                                <span className="text-[8px] text-text-secondary">AST</span>
                              </div>
                              <div>
                                <span className="text-accent font-black block">{player.stats?.avgRating || '8.5'}</span>
                                <span className="text-[8px] text-text-secondary">RATING</span>
                              </div>
                            </div>
                          </td>

                          {/* 7. Admin Action Buttons */}
                          <td className="py-3 px-4 text-right min-w-[180px]">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* View Full Passport Modal */}
                              <button
                                onClick={() => {
                                  triggerHaptic('light');
                                  setSelectedPlayerForDetail(player);
                                }}
                                className="p-1.5 rounded-lg bg-surface-elevated hover:bg-background border border-border text-text-secondary hover:text-accent transition-colors"
                                title="View Full User Passport"
                              >
                                <Eye size={13} />
                              </button>

                              {/* Direct Message */}
                              <button
                                onClick={() => handleStartDM(player.id)}
                                className="p-1.5 rounded-lg bg-surface-elevated hover:bg-background border border-border text-text-secondary hover:text-accent transition-colors"
                                title="Send Direct Message"
                              >
                                <MessageSquare size={13} />
                              </button>

                              {/* Toggle Verification Badge */}
                              <button
                                onClick={() => toggleVerifyMutation.mutate(player.id)}
                                disabled={toggleVerifyMutation.isPending}
                                className={`p-1.5 rounded-lg border transition-colors ${
                                  player.isVerified
                                    ? 'bg-accent/15 border-accent/40 text-accent hover:bg-accent/25'
                                    : 'bg-surface-elevated border-border text-text-secondary hover:text-accent'
                                }`}
                                title={player.isVerified ? "Remove Verification Badge" : "Grant Verified Athlete Badge"}
                              >
                                <CheckCircle2 size={13} />
                              </button>

                              {/* Edit Role / Status */}
                              <button
                                onClick={() => {
                                  triggerHaptic('light');
                                  setEditingPlayer(player);
                                  setEditRole(player.role || 'PLAYER');
                                  setEditIsSuspended(player.isSuspended || false);
                                }}
                                className="p-1.5 rounded-lg bg-surface-elevated hover:bg-background border border-border text-text-secondary hover:text-warning transition-colors"
                                title="Edit Role & Account Status"
                              >
                                <Edit3 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. PENDING TOURNAMENT REGISTRATIONS REVIEW QUEUE TAB */}
      {/* ========================================================================= */}
      {activeTab === 'registrations' && (
        <div className="space-y-4 animate-fade-in">
          {pendingList.length === 0 ? (
            <div className="p-12 text-center bg-surface border border-border rounded-2xl sm:rounded-3xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/30 mx-auto flex items-center justify-center text-accent">
                <Check size={24} />
              </div>
              <h3 className="text-base font-bold text-text-primary">No Pending Registrations</h3>
              <p className="text-xs text-text-secondary max-w-sm mx-auto">
                All tournament team registrations and payment proofs have been reviewed and approved.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {pendingList.map((req: any) => {
                const hasReceipt = !!req.payment?.receipt;

                return (
                  <div 
                    key={req.id || `${req.tournamentId}-${req.teamId}`}
                    className="p-4 sm:p-5 rounded-2xl bg-surface border border-border/80 hover:border-accent/40 transition-all flex flex-col justify-between space-y-3 shadow-md"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="text-[11px] font-bold text-accent uppercase tracking-wider block">
                          {req.tournament?.name || 'Tournament'}
                        </span>
                        <h3 className="text-base font-black text-text-primary mt-0.5">
                          {req.team?.name || 'Team'}
                        </h3>
                        <div className="flex items-center gap-2 text-xs text-text-secondary mt-1">
                          <span>Captain: <strong className="text-text-primary">{req.team?.captain?.name || 'Captain'}</strong></span>
                          {req.team?.captain?.phone && (
                            <span className="flex items-center gap-1 text-[11px] font-mono">
                              <Phone size={10} className="text-accent" /> {req.team.captain.phone}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-xs text-text-secondary block">Fee</span>
                        <span className="text-sm font-black text-text-primary">
                          PKR {req.payment?.amount?.toLocaleString() || req.tournament?.entryFee?.toLocaleString() || 0}
                        </span>
                        <Badge variant={hasReceipt ? 'warning' : 'default'} className="text-[10px] mt-1 block">
                          {hasReceipt ? 'RECEIPT ATTACHED' : 'PAY LATER'}
                        </Badge>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2">
                      <div>
                        {hasReceipt ? (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => setViewReceiptUrl(req.payment.receipt)}
                            className="text-xs flex items-center gap-1.5 h-8"
                          >
                            <Receipt size={13} /> View Receipt
                          </Button>
                        ) : (
                          <span className="text-[11px] text-text-secondary flex items-center gap-1">
                            <AlertCircle size={12} className="text-warning" /> Pay at least 2 days prior
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={rejectMutation.isPending}
                          onClick={() => rejectMutation.mutate({ tournamentId: req.tournamentId, teamId: req.teamId })}
                          className="h-8 px-3 text-xs"
                        >
                          <X size={14} className="mr-1" /> Reject
                        </Button>

                        <Button
                          variant="accent"
                          size="sm"
                          disabled={confirmMutation.isPending}
                          onClick={() => confirmMutation.mutate({ tournamentId: req.tournamentId, teamId: req.teamId })}
                          className="h-8 px-3 text-xs font-bold shadow-xs"
                        >
                          <Check size={14} className="mr-1" /> Confirm Squad
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. MODAL: COMPLETE USER PASSPORT / DOSSIER DETAILS */}
      {/* ========================================================================= */}
      <Modal 
        isOpen={Boolean(selectedPlayerForDetail)} 
        onClose={() => setSelectedPlayerForDetail(null)} 
        title="👤 Complete User & Athlete Passport"
        size="lg"
      >
        {selectedPlayerForDetail && (
          <div className="space-y-4 pt-1 max-h-[75vh] overflow-y-auto pr-1">
            {/* Top Profile Header */}
            <div className="p-4 rounded-2xl bg-surface-elevated border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-background border-2 border-accent/40 flex items-center justify-center text-accent font-black text-xl overflow-hidden shadow-md flex-shrink-0">
                  {selectedPlayerForDetail.photo ? (
                    <img src={selectedPlayerForDetail.photo} alt={selectedPlayerForDetail.name} className="w-full h-full object-cover" />
                  ) : (
                    <span>{selectedPlayerForDetail.name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}</span>
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-base sm:text-lg font-black text-text-primary">
                      {selectedPlayerForDetail.name}
                    </h3>
                    {selectedPlayerForDetail.isVerified && (
                      <span title="Verified Athlete">
                        <CheckCircle2 size={16} className="text-accent" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-secondary font-mono mt-0.5">
                    Role: <strong className="text-accent">{selectedPlayerForDetail.role}</strong> • User ID: {selectedPlayerForDetail.id}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleStartDM(selectedPlayerForDetail.id)}
                  className="h-8 text-xs flex items-center gap-1"
                >
                  <MessageSquare size={13} />
                  <span>Send DM</span>
                </Button>
                <Button
                  variant={selectedPlayerForDetail.isVerified ? "outline" : "accent"}
                  size="sm"
                  onClick={() => toggleVerifyMutation.mutate(selectedPlayerForDetail.id)}
                  className="h-8 text-xs font-bold"
                >
                  {selectedPlayerForDetail.isVerified ? "Unverify" : "Verify Badge"}
                </Button>
              </div>
            </div>

            {/* Contact & Geography */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-background/80 border border-border text-xs">
              <div>
                <span className="text-text-secondary block text-[10px] uppercase font-mono">Email Address</span>
                <span className="font-bold text-text-primary break-all">{selectedPlayerForDetail.email || 'None'}</span>
              </div>
              <div>
                <span className="text-text-secondary block text-[10px] uppercase font-mono">Phone / WhatsApp</span>
                <span className="font-bold text-text-primary font-mono">{selectedPlayerForDetail.phone || 'None'}</span>
              </div>
              <div>
                <span className="text-text-secondary block text-[10px] uppercase font-mono">City & Country</span>
                <span className="font-bold text-text-primary">{selectedPlayerForDetail.city || 'Lahore'}, {selectedPlayerForDetail.country || 'Pakistan'}</span>
              </div>
            </div>

            {/* Athletic & Physical Attributes */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary mb-2 flex items-center gap-1.5">
                <Shield size={13} className="text-accent" /> Physical Attributes & Playing Style
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-surface-elevated border border-border">
                  <span className="text-[10px] text-text-secondary block font-mono">POSITION</span>
                  <span className="font-black text-accent text-sm">{selectedPlayerForDetail.position || 'PIVOT'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-elevated border border-border">
                  <span className="text-[10px] text-text-secondary block font-mono">JERSEY #</span>
                  <span className="font-black text-text-primary text-sm">#{selectedPlayerForDetail.jerseyNumber || 10}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-elevated border border-border">
                  <span className="text-[10px] text-text-secondary block font-mono">PREFERRED FOOT</span>
                  <span className="font-black text-text-primary text-sm">{selectedPlayerForDetail.preferredFoot || 'RIGHT'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-elevated border border-border">
                  <span className="text-[10px] text-text-secondary block font-mono">HEIGHT / WEIGHT</span>
                  <span className="font-black text-text-primary text-sm">
                    {selectedPlayerForDetail.height || 175}cm / {selectedPlayerForDetail.weight || 70}kg
                  </span>
                </div>
              </div>
            </div>

            {/* Career Match Stats Box */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary mb-2 flex items-center gap-1.5">
                <Trophy size={13} className="text-accent" /> Career Performance & Aggregates
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-background border border-border">
                  <span className="text-base font-black text-accent block">{selectedPlayerForDetail.stats?.goals || 0}</span>
                  <span className="text-[9px] text-text-secondary font-mono">GOALS</span>
                </div>
                <div className="p-2 rounded-xl bg-background border border-border">
                  <span className="text-base font-black text-text-primary block">{selectedPlayerForDetail.stats?.assists || 0}</span>
                  <span className="text-[9px] text-text-secondary font-mono">ASSISTS</span>
                </div>
                <div className="p-2 rounded-xl bg-background border border-border">
                  <span className="text-base font-black text-accent block">{selectedPlayerForDetail.stats?.avgRating || '8.5'}</span>
                  <span className="text-[9px] text-text-secondary font-mono">AVG RATING</span>
                </div>
                <div className="p-2 rounded-xl bg-background border border-border">
                  <span className="text-base font-black text-text-primary block">{selectedPlayerForDetail.stats?.matchesPlayed || 0}</span>
                  <span className="text-[9px] text-text-secondary font-mono">MATCHES</span>
                </div>
                <div className="p-2 rounded-xl bg-background border border-border">
                  <span className="text-base font-black text-warning block">{selectedPlayerForDetail.stats?.potms || 0}</span>
                  <span className="text-[9px] text-text-secondary font-mono">POTM</span>
                </div>
                <div className="p-2 rounded-xl bg-background border border-border">
                  <span className="text-base font-black text-danger block">
                    {selectedPlayerForDetail.stats?.yellowCards || 0}Y / {selectedPlayerForDetail.stats?.redCards || 0}R
                  </span>
                  <span className="text-[9px] text-text-secondary font-mono">CARDS</span>
                </div>
              </div>
            </div>

            {/* Teams & Club Memberships */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-surface-elevated border border-border space-y-1.5">
                <span className="text-[10px] text-text-secondary uppercase font-mono block">Primary Squad</span>
                {selectedPlayerForDetail.team ? (
                  <div className="flex items-center gap-2">
                    <Shield size={14} className="text-accent" />
                    <span className="font-bold text-text-primary">{selectedPlayerForDetail.team.name}</span>
                  </div>
                ) : (
                  <span className="text-text-secondary italic">No team assigned (Free Agent)</span>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-surface-elevated border border-border space-y-1.5">
                <span className="text-[10px] text-text-secondary uppercase font-mono block">Club Memberships</span>
                {selectedPlayerForDetail.clubs?.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {selectedPlayerForDetail.clubs.map((c: any) => (
                      <span key={c.id} className="px-2 py-0.5 rounded-lg bg-background text-[11px] font-bold border border-border">
                        ⚽ {c.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-text-secondary italic">No clubs joined</span>
                )}
              </div>
            </div>

            {/* Bio & Socials */}
            {selectedPlayerForDetail.bio && (
              <div className="p-3 rounded-2xl bg-background border border-border text-xs">
                <span className="text-[10px] text-text-secondary uppercase font-mono block mb-1">Athlete Bio</span>
                <p className="text-text-primary leading-relaxed">{selectedPlayerForDetail.bio}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ========================================================================= */}
      {/* 6. MODAL: EDIT USER ROLE & ACCOUNT STATUS */}
      {/* ========================================================================= */}
      <Modal
        isOpen={Boolean(editingPlayer)}
        onClose={() => setEditingPlayer(null)}
        title="⚙️ Manage User Role & Account Status"
        size="md"
      >
        {editingPlayer && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              adminUpdateMutation.mutate({
                id: editingPlayer.id,
                data: {
                  role: editRole,
                  isSuspended: editIsSuspended,
                },
              });
            }}
            className="space-y-4 pt-1"
          >
            <div className="p-3 rounded-xl bg-background/80 border border-border flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-surface-elevated border border-accent/30 flex items-center justify-center font-bold text-accent">
                {editingPlayer.name?.substring(0, 2).toUpperCase() || 'SQ'}
              </div>
              <div>
                <h4 className="font-bold text-xs text-text-primary">{editingPlayer.name}</h4>
                <p className="text-[10px] text-text-secondary">{editingPlayer.email} • {editingPlayer.city}</p>
              </div>
            </div>

            {/* Select Role */}
            <div>
              <label className="block text-xs font-bold text-text-secondary mb-1">Platform Role</label>
              <select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value)}
                className="w-full bg-background border border-border rounded-xl p-2.5 text-xs text-text-primary focus:outline-none focus:border-accent"
              >
                <option value="PLAYER">PLAYER (Standard Athlete)</option>
                <option value="CAPTAIN">CAPTAIN (Team & Squad Manager)</option>
                <option value="REFEREE">REFEREE (Match Official)</option>
                <option value="ADMIN">ADMIN (Tournament & Venue Manager)</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN (Full Platform Authority)</option>
              </select>
            </div>

            {/* Suspend Status Switch */}
            <div className="p-3 rounded-xl bg-background border border-border flex items-center justify-between">
              <div>
                <span className="block text-xs font-bold text-text-primary">Account Suspension</span>
                <span className="text-[10px] text-text-secondary">Temporarily prevent user from creating clubs or playing matches</span>
              </div>
              <input
                type="checkbox"
                checked={editIsSuspended}
                onChange={(e) => setEditIsSuspended(e.target.checked)}
                className="w-4 h-4 text-accent bg-background border-border rounded focus:ring-accent"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditingPlayer(null)}
                className="h-9 px-4 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="accent"
                size="sm"
                disabled={adminUpdateMutation.isPending}
                className="h-9 px-4 text-xs font-bold"
              >
                {adminUpdateMutation.isPending ? 'Saving...' : 'Update User'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* ========================================================================= */}
      {/* 7. MODAL: PAYMENT RECEIPT IMAGE PROOF */}
      {/* ========================================================================= */}
      <Modal isOpen={!!viewReceiptUrl} onClose={() => setViewReceiptUrl(null)} title="Payment Receipt Proof">
        <div className="flex justify-center items-center p-2">
          {viewReceiptUrl && (
            <img 
              src={viewReceiptUrl} 
              alt="Receipt Proof" 
              className="max-w-full max-h-[70vh] object-contain rounded-xl border border-border shadow-xl" 
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
