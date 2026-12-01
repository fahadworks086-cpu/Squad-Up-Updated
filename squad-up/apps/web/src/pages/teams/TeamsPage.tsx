import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Table } from '../../components/ui/Table';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { StatsCard } from '../../components/ui/StatsCard';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { teamsApi, communitiesApi } from '../../services/api';
import { 
  Shield, 
  Users, 
  UserPlus, 
  Mail, 
  Plus, 
  Trash2, 
  Check, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  MapPin, 
  Shirt, 
  Flame, 
  ArrowRight, 
  ChevronRight, 
  ChevronLeft, 
  Search, 
  LayoutGrid, 
  ListFilter, 
  Crown, 
  ExternalLink,
  Send,
  AlertCircle
} from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { triggerHaptic } from '../../lib/native';

const FUTSAL_POSITIONS = [
  { id: 'GK', label: 'Goalkeeper', badge: '🧤 GK', desc: 'Shot-stopper & distributor' },
  { id: 'FIXO', label: 'Fixo (Defender)', badge: '🛡️ FIX', desc: 'Defensive anchor & organizer' },
  { id: 'ALA_L', label: 'Ala Left (Wing)', badge: '⚡ ALA-L', desc: 'Flank creator & dribbler' },
  { id: 'ALA_R', label: 'Ala Right (Wing)', badge: '⚡ ALA-R', desc: 'Flank dynamo & shooter' },
  { id: 'PIVOT', label: 'Pivot (Striker)', badge: '🎯 PIV', desc: 'Target man & clinical finisher' },
  { id: 'UNIVERSAL', label: 'Universal', badge: '🔄 UNI', desc: 'All-around pitch player' },
];

interface PlayerInvite {
  name: string;
  email: string;
  position: string;
  jerseyNumber?: number;
}

export default function TeamsPage() {
  const queryClient = useQueryClient();
  const { addToast } = useUIStore();
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  // Filters & State
  const [activeTab, setActiveTab] = useState<'all' | 'my' | 'verified'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Registration Modal State
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [registrationStep, setRegistrationStep] = useState<1 | 2 | 3>(1);

  // Form State
  const [teamForm, setTeamForm] = useState({
    name: '',
    communityId: '',
    city: '',
    jersey: 'Green & Black',
    logo: '',
    captainPosition: 'PIVOT',
    captainJerseyNumber: 10,
  });

  const [playersList, setPlayersList] = useState<PlayerInvite[]>([
    { name: '', email: '', position: 'GK', jerseyNumber: 1 },
    { name: '', email: '', position: 'FIXO', jerseyNumber: 4 },
    { name: '', email: '', position: 'ALA_L', jerseyNumber: 7 },
  ]);

  // Selected Team Details Modal State
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  // Inline Add Player Form in Details Modal
  const [newPlayer, setNewPlayer] = useState({
    name: '',
    email: '',
    position: 'UNIVERSAL',
    jerseyNumber: 11,
  });
  const [isAddingPlayerInline, setIsAddingPlayerInline] = useState(false);

  // Queries
  const { data: communitiesResponse } = useQuery({
    queryKey: ['communities'],
    queryFn: async () => {
      const res = await communitiesApi.getAll();
      return res.data;
    }
  });
  const communities = communitiesResponse || [];

  const { data: teamsResponse, isLoading } = useQuery({
    queryKey: ['teams'],
    queryFn: async () => {
      const res = await teamsApi.getAll();
      return res.data;
    }
  });
  const teams = teamsResponse || [];

  const { data: selectedTeamData, isLoading: isLoadingDetails } = useQuery({
    queryKey: ['team', selectedTeamId],
    queryFn: async () => {
      if (!selectedTeamId) return null;
      const res = await teamsApi.getById(selectedTeamId);
      return res.data;
    },
    enabled: !!selectedTeamId,
  });

  // Mutations
  const createTeamMutation = useMutation({
    mutationFn: (data: any) => teamsApi.create(data),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      triggerHaptic('success');
      addToast({ 
        type: 'success', 
        title: 'Team Registered Successfully! 🏆',
        description: 'Invitation emails have been sent to your players with their positions.',
      });
      setIsRegisterModalOpen(false);
      resetRegisterForm();
    },
    onError: (err: any) => {
      triggerHaptic('error');
      addToast({ 
        type: 'error', 
        title: 'Failed to create team',
        description: err.response?.data?.message || 'Please check your inputs and try again.',
      });
    }
  });

  const deleteTeamMutation = useMutation({
    mutationFn: (id: string) => teamsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      triggerHaptic('medium');
      addToast({ type: 'success', title: 'Team removed' });
      if (selectedTeamId) setIsDetailsModalOpen(false);
    },
    onError: (err: any) => {
      addToast({ type: 'error', title: 'Failed to delete team', description: err.response?.data?.message });
    }
  });

  const verifyTeamMutation = useMutation({
    mutationFn: (id: string) => teamsApi.update(id, { isVerified: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      if (selectedTeamId) queryClient.invalidateQueries({ queryKey: ['team', selectedTeamId] });
      triggerHaptic('success');
      addToast({ type: 'success', title: 'Team officially verified! 🛡️' });
    }
  });

  const addPlayerMutation = useMutation({
    mutationFn: ({ teamId, data }: { teamId: string; data: any }) => teamsApi.addPlayer(teamId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['team', selectedTeamId] });
      triggerHaptic('success');
      addToast({ 
        type: 'success', 
        title: 'Player added & invitation email sent!', 
        description: `An invite was sent to ${newPlayer.email || newPlayer.name}.`
      });
      setNewPlayer({ name: '', email: '', position: 'UNIVERSAL', jerseyNumber: 11 });
      setIsAddingPlayerInline(false);
    },
    onError: (err: any) => {
      triggerHaptic('error');
      addToast({ 
        type: 'error', 
        title: 'Could not add player', 
        description: err.response?.data?.message || 'Error inviting player.' 
      });
    }
  });

  const removePlayerMutation = useMutation({
    mutationFn: ({ teamId, playerId }: { teamId: string; playerId: string }) => teamsApi.removePlayer(teamId, playerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['team', selectedTeamId] });
      triggerHaptic('medium');
      addToast({ type: 'success', title: 'Player removed from squad' });
    }
  });

  const resetRegisterForm = () => {
    setRegistrationStep(1);
    setTeamForm({
      name: '',
      communityId: communities[0]?.id || '',
      city: communities[0]?.city || 'Lahore',
      jersey: 'Green & Black',
      logo: '',
      captainPosition: user?.position || 'PIVOT',
      captainJerseyNumber: user?.jerseyNumber || 10,
    });
    setPlayersList([
      { name: '', email: '', position: 'GK', jerseyNumber: 1 },
      { name: '', email: '', position: 'FIXO', jerseyNumber: 4 },
      { name: '', email: '', position: 'ALA_L', jerseyNumber: 7 },
    ]);
  };

  const handleOpenRegister = () => {
    resetRegisterForm();
    if (communities.length > 0 && !teamForm.communityId) {
      setTeamForm((prev) => ({
        ...prev,
        communityId: communities[0].id,
        city: communities[0].city,
      }));
    }
    setIsRegisterModalOpen(true);
  };

  const handleAddPlayerRow = () => {
    triggerHaptic('light');
    setPlayersList((prev) => [
      ...prev,
      { name: '', email: '', position: 'UNIVERSAL', jerseyNumber: prev.length + 5 },
    ]);
  };

  const handleRemovePlayerRow = (idx: number) => {
    triggerHaptic('light');
    setPlayersList((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdatePlayerRow = (idx: number, field: keyof PlayerInvite, val: any) => {
    setPlayersList((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: val };
      return copy;
    });
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamForm.name.trim()) {
      addToast({ type: 'error', title: 'Please enter a team name' });
      return;
    }
    if (!teamForm.communityId) {
      addToast({ type: 'error', title: 'Please select a community / home ground' });
      return;
    }

    const validPlayers = playersList
      .filter((p) => p.name.trim() || p.email.trim())
      .map((p) => ({
        name: p.name.trim() || (p.email ? p.email.split('@')[0] : 'Player'),
        email: p.email.trim() ? p.email.trim().toLowerCase() : undefined,
        position: p.position || 'UNIVERSAL',
        jerseyNumber: p.jerseyNumber ? Number(p.jerseyNumber) : undefined,
      }));

    createTeamMutation.mutate({
      name: teamForm.name.trim(),
      communityId: teamForm.communityId,
      city: teamForm.city,
      jersey: teamForm.jersey,
      logo: teamForm.logo || undefined,
      captainPosition: teamForm.captainPosition,
      captainJerseyNumber: Number(teamForm.captainJerseyNumber) || 10,
      players: validPlayers,
    });
  };

  // Filtered Teams
  const filteredTeams = teams.filter((t: any) => {
    const matchesSearch = 
      t.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.city?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.captain?.name?.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (activeTab === 'my') {
      const isCaptain = t.captainId === user?.id;
      const isMember = t.players?.some((p: any) => p.playerId === user?.id || (user?.email && p.playerEmail === user.email.toLowerCase()));
      return isCaptain || isMember;
    }
    if (activeTab === 'verified') {
      return t.isVerified;
    }
    return true;
  });

  // Calculate statistics
  const totalTeamsCount = teams.length;
  const verifiedTeamsCount = teams.filter((t: any) => t.isVerified).length;
  const myTeamsCount = teams.filter((t: any) => t.captainId === user?.id || t.players?.some((p: any) => p.playerId === user?.id)).length;
  const totalPlayersCount = teams.reduce((acc: number, t: any) => acc + (t._count?.players || t.playerCount || 1), 0);

  const getPositionBadge = (pos?: string) => {
    const match = FUTSAL_POSITIONS.find((p) => p.id === pos || p.label === pos);
    return match ? match.badge : (pos || '🔄 UNI');
  };

  const isCaptainOfSelectedTeam = selectedTeamData?.captainId === user?.id || isAdmin;

  return (
    <div className="space-y-6 sm:space-y-8 pb-16">
      {/* Top Header & Action */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-accent/15 text-accent border border-accent/30">
              ⚡ Club Management &amp; Drafts
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-text-primary">
            Teams &amp; Squads
          </h1>
          <p className="text-text-secondary text-xs sm:text-sm max-w-xl">
            Register your club, assign squad positions, and automatically invite teammates via email.
          </p>
        </div>

        <Button 
          variant="accent" 
          size="lg"
          className="w-full sm:w-auto flex items-center justify-center gap-2.5 font-bold shadow-[0_0_20px_rgba(0,255,102,0.25)] hover:shadow-[0_0_30px_rgba(0,255,102,0.4)] transition-all"
          onClick={handleOpenRegister}
        >
          <Plus size={18} className="stroke-[3]" /> Register My Team
        </Button>
      </div>

      {/* Stats Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatsCard
          title="Total Registered Teams"
          value={totalTeamsCount}
          icon={<Shield className="w-5 h-5" />}
          accentColor="#00FF66"
        />
        <StatsCard
          title="My Squads &amp; Clubs"
          value={myTeamsCount}
          icon={<Crown className="w-5 h-5" />}
          accentColor="#FFB800"
          description={myTeamsCount > 0 ? "You're captaining/playing" : "Join or create a team"}
        />
        <StatsCard
          title="Squad Athletes"
          value={totalPlayersCount}
          icon={<Users className="w-5 h-5" />}
          accentColor="#38BDF8"
        />
        <StatsCard
          title="Verified Clubs"
          value={verifiedTeamsCount}
          icon={<CheckCircle2 className="w-5 h-5" />}
          accentColor="#A855F7"
        />
      </div>

      {/* Controls & Search Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-surface/60 backdrop-blur-md p-3 rounded-2xl border border-border/60">
        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-background/80 rounded-xl border border-border/40">
          <button
            onClick={() => { setActiveTab('all'); triggerHaptic('light'); }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'all' 
                ? 'bg-accent text-black shadow-sm' 
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            All Teams ({teams.length})
          </button>
          <button
            onClick={() => { setActiveTab('my'); triggerHaptic('light'); }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'my' 
                ? 'bg-accent text-black shadow-sm' 
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Crown size={13} /> My Teams ({myTeamsCount})
          </button>
          <button
            onClick={() => { setActiveTab('verified'); triggerHaptic('light'); }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'verified' 
                ? 'bg-accent text-black shadow-sm' 
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Verified ({verifiedTeamsCount})
          </button>
        </div>

        {/* Search & View Toggle */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
            <input
              type="text"
              placeholder="Search team, city, captain..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-background/80 rounded-xl border border-border/60 text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent/80 transition-colors"
            />
          </div>

          <div className="flex items-center bg-background/80 rounded-xl border border-border/40 p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${
                viewMode === 'grid' ? 'bg-white/10 text-accent' : 'text-text-secondary hover:text-text-primary'
              }`}
              title="Grid View"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${
                viewMode === 'table' ? 'bg-white/10 text-accent' : 'text-text-secondary hover:text-text-primary'
              }`}
              title="Table View"
            >
              <ListFilter size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content View */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-48 rounded-2xl bg-surface/40 animate-pulse border border-border/40 p-5 space-y-3" />
          ))}
        </div>
      ) : filteredTeams.length === 0 ? (
        <div className="text-center py-16 px-4 bg-surface/30 rounded-2xl border border-dashed border-border/80 flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent mb-4">
            <Shield className="w-8 h-8 opacity-80" />
          </div>
          <h3 className="text-lg font-bold text-text-primary">No Teams Found</h3>
          <p className="text-sm text-text-secondary mt-1 max-w-sm">
            {searchQuery ? `No teams match "${searchQuery}"` : "Be the first to register a futsal club and draft your squad!"}
          </p>
          <Button 
            variant="accent" 
            className="mt-5 font-bold"
            onClick={handleOpenRegister}
          >
            <Plus size={16} /> Register New Team
          </Button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredTeams.map((team: any) => {
            const isCaptain = team.captainId === user?.id;
            const squadCount = team._count?.players || team.playerCount || 1;

            return (
              <div
                key={team.id}
                onClick={() => {
                  setSelectedTeamId(team.id);
                  setIsDetailsModalOpen(true);
                  triggerHaptic('light');
                }}
                className="group relative bg-surface/80 hover:bg-surface border border-border/70 hover:border-accent/40 rounded-2xl p-5 transition-all duration-300 hover-lift cursor-pointer overflow-hidden shadow-lg flex flex-col justify-between"
              >
                {/* Background ambient badge glow */}
                <div className="absolute -top-12 -right-12 w-32 h-32 bg-accent/5 rounded-full blur-2xl group-hover:bg-accent/10 transition-colors" />

                <div>
                  {/* Top Bar: Crest / Logo + Verification */}
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#21262D] to-[#161B22] border border-border/80 flex items-center justify-center text-xl font-black text-accent shadow-inner">
                        {team.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-extrabold text-base sm:text-lg text-text-primary group-hover:text-accent transition-colors line-clamp-1">
                          {team.name}
                        </h3>
                        <div className="flex items-center gap-1.5 text-xs text-text-secondary mt-0.5">
                          <MapPin size={12} className="text-text-secondary/80" />
                          <span>{team.city || team.community?.name || 'Local'}</span>
                        </div>
                      </div>
                    </div>

                    <Badge variant={team.isVerified ? 'success' : 'warning'} className="text-[10px] px-2 py-0.5">
                      {team.isVerified ? 'Verified' : 'Pending'}
                    </Badge>
                  </div>

                  {/* Team Details Specs */}
                  <div className="grid grid-cols-2 gap-2 my-3 p-3 bg-background/50 rounded-xl border border-border/40 text-xs">
                    <div>
                      <span className="text-text-secondary block text-[11px]">Captain</span>
                      <span className="font-semibold text-text-primary flex items-center gap-1 mt-0.5">
                        <Crown size={12} className="text-accent" />
                        {team.captain?.name || 'Assigned'}
                      </span>
                    </div>
                    <div>
                      <span className="text-text-secondary block text-[11px]">Squad Size</span>
                      <span className="font-semibold text-text-primary flex items-center gap-1 mt-0.5">
                        <Users size={12} className="text-text-secondary" />
                        {squadCount} Players
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Card Footer */}
                <div className="flex items-center justify-between pt-3 border-t border-border/40 mt-2">
                  <div className="flex items-center gap-1 text-[11px] text-accent font-semibold group-hover:translate-x-1 transition-transform">
                    <span>Inspect Squad &amp; Roster</span>
                    <ArrowRight size={13} />
                  </div>

                  {isCaptain && (
                    <span className="px-2 py-0.5 rounded-md bg-accent/15 text-accent text-[10px] font-bold border border-accent/20">
                      Your Team
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Table
          columns={[
            { 
              key: 'name', 
              header: 'Team Name',
              render: (item: any) => (
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center font-bold text-accent text-sm">
                    {item.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <span className="font-bold text-text-primary">{item.name}</span>
                    <span className="block text-[11px] text-text-secondary">{item.city || item.community?.name || '-'}</span>
                  </div>
                </div>
              )
            },
            { 
              key: 'captain', 
              header: 'Captain',
              render: (item: any) => (
                <span className="flex items-center gap-1.5 font-medium text-xs">
                  <Crown size={13} className="text-accent" /> {item.captain?.name || '-'}
                </span>
              )
            },
            { 
              key: 'playerCount', 
              header: 'Squad Size',
              render: (item: any) => (
                <span className="px-2.5 py-1 bg-surface rounded-lg text-xs font-semibold text-text-secondary">
                  {item._count?.players || item.playerCount || 1} players
                </span>
              )
            },
            { 
              key: 'status', 
              header: 'Status',
              render: (item: any) => (
                <Badge variant={item.isVerified ? 'success' : 'warning'}>
                  {item.isVerified ? 'Verified' : 'Pending Verification'}
                </Badge>
              )
            },
            {
              key: 'actions',
              header: 'Actions',
              render: (item: any) => (
                <div className="flex gap-2 justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs font-semibold text-accent"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedTeamId(item.id);
                      setIsDetailsModalOpen(true);
                    }}
                  >
                    View Squad
                  </Button>
                  {isAdmin && !item.isVerified && (
                    <Button 
                      variant="accent" 
                      size="sm" 
                      className="p-1.5 h-auto" 
                      onClick={(e) => { e.stopPropagation(); verifyTeamMutation.mutate(item.id); }}
                    >
                      <Check size={14} />
                    </Button>
                  )}
                  {(isAdmin || item.captainId === user?.id) && (
                    <Button 
                      variant="danger" 
                      size="sm" 
                      className="p-1.5 h-auto" 
                      onClick={(e) => { e.stopPropagation(); deleteTeamMutation.mutate(item.id); }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>
              )
            }
          ]}
          data={filteredTeams}
          keyExtractor={(item: any) => item.id}
        />
      )}

      {/* ========================================================== */}
      {/* 🚀 MULTI-STEP TEAM REGISTRATION MODAL */}
      {/* ========================================================== */}
      <Modal 
        isOpen={isRegisterModalOpen} 
        onClose={() => setIsRegisterModalOpen(false)} 
        title="Register New Team &amp; Draft Squad"
        size="lg"
      >
        {/* Step Indicator Header */}
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-border/50">
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((s) => (
              <div 
                key={s} 
                className={`flex items-center justify-center w-7 h-7 rounded-full text-xs font-black transition-all ${
                  registrationStep === s
                    ? 'bg-accent text-black scale-105 shadow-[0_0_10px_rgba(0,255,102,0.4)]'
                    : registrationStep > s
                      ? 'bg-accent/20 text-accent'
                      : 'bg-surface text-text-secondary'
                }`}
              >
                {registrationStep > s ? '✓' : s}
              </div>
            ))}
          </div>

          <span className="text-xs font-bold text-accent uppercase tracking-wider">
            {registrationStep === 1 && 'Step 1: Club Identity & Captain Position'}
            {registrationStep === 2 && 'Step 2: Squad Email Draft & Positions'}
            {registrationStep === 3 && 'Step 3: Review & Launch'}
          </span>
        </div>

        <form onSubmit={handleRegisterSubmit} className="space-y-4">
          {/* STEP 1: Club & Captain Setup */}
          {registrationStep === 1 && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-accent/5 border border-accent/20 rounded-xl p-3.5 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                <p className="text-xs text-text-secondary leading-relaxed">
                  As the creator, you will automatically be designated as <strong className="text-text-primary">Team Captain</strong>. Choose your position on the pitch and customize your team details below.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input 
                  label="Team / Club Name" 
                  placeholder="e.g. Lahore Strikers FC, Karachi Kings"
                  value={teamForm.name} 
                  onChange={(e) => setTeamForm({...teamForm, name: e.target.value})} 
                  required 
                />

                <Select
                  label="Home Ground / Community"
                  placeholder="Select home community..."
                  value={teamForm.communityId}
                  onChange={(val) => {
                    const comm = communities.find((c: any) => c.id === val);
                    setTeamForm({
                      ...teamForm, 
                      communityId: val,
                      city: comm?.city || teamForm.city || 'Lahore'
                    });
                  }}
                  options={communities.map((c: any) => ({ value: c.id, label: `${c.name} (${c.city})` }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input 
                  label="Jersey Colors / Theme" 
                  placeholder="e.g. Red &amp; White / Neon Yellow"
                  value={teamForm.jersey} 
                  onChange={(e) => setTeamForm({...teamForm, jersey: e.target.value})} 
                />

                <Input 
                  label="City / Region" 
                  placeholder="e.g. Lahore, Islamabad, Karachi"
                  value={teamForm.city} 
                  onChange={(e) => setTeamForm({...teamForm, city: e.target.value})} 
                />
              </div>

              {/* Captain Position Selector */}
              <div className="pt-2">
                <label className="block text-xs font-semibold text-text-primary mb-2">
                  Your Pitch Position (Captain: {user?.name || 'You'})
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {FUTSAL_POSITIONS.map((pos) => {
                    const isSelected = teamForm.captainPosition === pos.id;
                    return (
                      <button
                        type="button"
                        key={pos.id}
                        onClick={() => {
                          setTeamForm({ ...teamForm, captainPosition: pos.id });
                          triggerHaptic('light');
                        }}
                        className={`p-2.5 rounded-xl text-left border transition-all ${
                          isSelected
                            ? 'bg-accent/15 border-accent text-accent shadow-sm ring-1 ring-accent'
                            : 'bg-background/60 border-border/60 text-text-secondary hover:border-border hover:text-text-primary'
                        }`}
                      >
                        <div className="text-xs font-extrabold flex items-center gap-1">
                          {pos.badge}
                        </div>
                        <div className="text-[10px] text-text-secondary/80 mt-0.5 truncate">
                          {pos.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <Button 
                  type="button" 
                  variant="accent" 
                  className="font-bold flex items-center gap-2"
                  onClick={() => {
                    if (!teamForm.name.trim()) {
                      addToast({ type: 'error', title: 'Team name is required' });
                      return;
                    }
                    if (!teamForm.communityId) {
                      addToast({ type: 'error', title: 'Please select a community' });
                      return;
                    }
                    setRegistrationStep(2);
                    triggerHaptic('medium');
                  }}
                >
                  Next: Add Teammates &amp; Invites <ChevronRight size={16} />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: Player Email Invites & Position Setup */}
          {registrationStep === 2 && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-accent/10 border border-accent/25 rounded-xl p-3.5 flex items-start gap-3">
                <Mail className="w-5 h-5 text-accent shrink-0 mt-0.5" />
                <div className="text-xs text-text-secondary space-y-1">
                  <p className="font-semibold text-text-primary">
                    ⚡ Instant Email Invitations &amp; Auto-Squad Assignment
                  </p>
                  <p>
                    Enter your players' names, email addresses, and positions. When team registration completes, SquadUp will email each player an official invite. Whenever they join or sign in, they will automatically be linked in this team!
                  </p>
                </div>
              </div>

              {/* Dynamic Players List */}
              <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
                {playersList.map((player, idx) => (
                  <div 
                    key={idx} 
                    className="p-3 bg-background/80 rounded-xl border border-border/70 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                  >
                    <div className="w-6 h-6 rounded-full bg-accent/15 text-accent flex items-center justify-center text-[11px] font-bold shrink-0">
                      #{idx + 1}
                    </div>

                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="Player Name (e.g. Ali Khan)"
                        value={player.name}
                        onChange={(e) => handleUpdatePlayerRow(idx, 'name', e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-surface rounded-lg border border-border/70 text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
                      />

                      <input
                        type="email"
                        placeholder="Email (e.g. ali@gmail.com)"
                        value={player.email}
                        onChange={(e) => handleUpdatePlayerRow(idx, 'email', e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-surface rounded-lg border border-border/70 text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
                      />

                      <select
                        value={player.position}
                        onChange={(e) => handleUpdatePlayerRow(idx, 'position', e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-surface rounded-lg border border-border/70 text-text-primary focus:outline-none focus:border-accent"
                      >
                        {FUTSAL_POSITIONS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.badge} — {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemovePlayerRow(idx)}
                      className="p-1.5 text-text-secondary hover:text-danger hover:bg-danger/10 rounded-lg transition-colors self-end sm:self-center"
                      title="Remove Player"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1">
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="sm" 
                  onClick={handleAddPlayerRow}
                  className="text-xs font-bold text-accent hover:bg-accent/10 flex items-center gap-1.5"
                >
                  <Plus size={14} /> Add Another Player
                </Button>

                <span className="text-xs text-text-secondary font-medium">
                  Squad Size: <strong className="text-text-primary">{1 + playersList.filter(p => p.name.trim() || p.email.trim()).length} players</strong> (Captain + Teammates)
                </span>
              </div>

              <div className="flex justify-between items-center pt-3 border-t border-border/40">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setRegistrationStep(1)}
                  className="flex items-center gap-1.5"
                >
                  <ChevronLeft size={16} /> Back
                </Button>

                <Button 
                  type="button" 
                  variant="accent" 
                  className="font-bold flex items-center gap-2"
                  onClick={() => {
                    setRegistrationStep(3);
                    triggerHaptic('medium');
                  }}
                >
                  Review Team &amp; Invites <ChevronRight size={16} />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: Review & Final Confirmation */}
          {registrationStep === 3 && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-surface/90 border border-border/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-accent/20 border border-accent/30 text-accent font-black text-xl flex items-center justify-center">
                      {teamForm.name.charAt(0).toUpperCase() || 'T'}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-lg text-text-primary">{teamForm.name}</h3>
                      <p className="text-xs text-text-secondary flex items-center gap-1">
                        <MapPin size={12} /> {teamForm.city || 'Home Community'} • {teamForm.jersey}
                      </p>
                    </div>
                  </div>
                  <Badge variant="success">Ready to Register</Badge>
                </div>

                <div className="p-3 bg-background/80 rounded-xl border border-border/60">
                  <span className="text-[11px] font-bold text-text-secondary uppercase block mb-1.5">
                    Captain &amp; Lineup
                  </span>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-text-primary flex items-center gap-1.5">
                      <Crown size={14} className="text-accent" /> {user?.name || 'Captain'} ({user?.email})
                    </span>
                    <span className="px-2 py-0.5 rounded bg-accent/15 text-accent font-bold">
                      {getPositionBadge(teamForm.captainPosition)}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-bold text-text-secondary uppercase block mb-1.5">
                    Invited Players ({playersList.filter(p => p.name.trim() || p.email.trim()).length})
                  </span>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {playersList
                      .filter((p) => p.name.trim() || p.email.trim())
                      .map((p, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2 bg-background/50 rounded-lg text-xs">
                          <span className="text-text-primary font-medium">
                            {p.name || p.email} {p.email && <span className="text-text-secondary text-[11px]">({p.email})</span>}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-white/5 text-text-secondary text-[10px] font-semibold">
                            {getPositionBadge(p.position)}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center pt-3 border-t border-border/40">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setRegistrationStep(2)}
                  className="flex items-center gap-1.5"
                >
                  <ChevronLeft size={16} /> Back
                </Button>

                <Button 
                  type="submit" 
                  variant="accent" 
                  size="lg"
                  disabled={createTeamMutation.isPending}
                  className="font-bold flex items-center gap-2 shadow-[0_0_20px_rgba(0,255,102,0.3)]"
                >
                  {createTeamMutation.isPending ? (
                    <>Creating &amp; Sending Invites...</>
                  ) : (
                    <>
                      <Send size={16} /> Confirm &amp; Register Team
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* ========================================================== */}
      {/* 🔍 TEAM SQUAD INSPECTION & ROSTER MODAL */}
      {/* ========================================================== */}
      <Modal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedTeamId(null);
          setIsAddingPlayerInline(false);
        }}
        title={selectedTeamData?.name || 'Team Squad & Details'}
        size="lg"
      >
        {isLoadingDetails ? (
          <div className="text-center py-12 text-text-secondary">Loading squad roster...</div>
        ) : selectedTeamData ? (
          <div className="space-y-5 animate-fade-in">
            {/* Header info */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-surface/90 rounded-2xl border border-border/80">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-accent/15 border border-accent/30 text-accent font-black text-2xl flex items-center justify-center">
                  {selectedTeamData.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-extrabold text-text-primary">{selectedTeamData.name}</h2>
                    <Badge variant={selectedTeamData.isVerified ? 'success' : 'warning'}>
                      {selectedTeamData.isVerified ? 'Verified Club' : 'Pending Verification'}
                    </Badge>
                  </div>
                  <p className="text-xs text-text-secondary mt-1 flex items-center gap-2">
                    <span className="flex items-center gap-1"><MapPin size={13} /> {selectedTeamData.city || selectedTeamData.community?.name || 'Local'}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1"><Crown size={13} className="text-accent" /> Captain: {selectedTeamData.captain?.name}</span>
                  </p>
                </div>
              </div>

              {isAdmin && !selectedTeamData.isVerified && (
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => verifyTeamMutation.mutate(selectedTeamData.id)}
                  disabled={verifyTeamMutation.isPending}
                >
                  Verify Team
                </Button>
              )}
            </div>

            {/* Squad Roster Section */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-extrabold text-text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <Users size={16} className="text-accent" /> Squad Lineup ({selectedTeamData.players?.length || 0})
                </h3>

                {isCaptainOfSelectedTeam && !isAddingPlayerInline && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs font-bold text-accent hover:bg-accent/10 flex items-center gap-1"
                    onClick={() => setIsAddingPlayerInline(true)}
                  >
                    <UserPlus size={14} /> + Invite More Players
                  </Button>
                )}
              </div>

              {/* Inline Add Player Form for Captains */}
              {isAddingPlayerInline && (
                <div className="p-3.5 mb-4 bg-background/90 rounded-xl border border-accent/30 space-y-3 animate-scale-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-accent">Invite New Player by Email</span>
                    <button 
                      onClick={() => setIsAddingPlayerInline(false)}
                      className="text-text-secondary hover:text-text-primary text-xs"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Player Name"
                      value={newPlayer.name}
                      onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
                      className="px-2.5 py-1.5 text-xs bg-surface rounded-lg border border-border/80 text-text-primary focus:outline-none focus:border-accent"
                    />
                    <input
                      type="email"
                      placeholder="Player Email Address"
                      value={newPlayer.email}
                      onChange={(e) => setNewPlayer({ ...newPlayer, email: e.target.value })}
                      className="px-2.5 py-1.5 text-xs bg-surface rounded-lg border border-border/80 text-text-primary focus:outline-none focus:border-accent"
                    />
                    <select
                      value={newPlayer.position}
                      onChange={(e) => setNewPlayer({ ...newPlayer, position: e.target.value })}
                      className="px-2.5 py-1.5 text-xs bg-surface rounded-lg border border-border/80 text-text-primary focus:outline-none focus:border-accent"
                    >
                      {FUTSAL_POSITIONS.map((p) => (
                        <option key={p.id} value={p.id}>{p.badge} — {p.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      variant="accent"
                      size="sm"
                      disabled={addPlayerMutation.isPending || (!newPlayer.name.trim() && !newPlayer.email.trim())}
                      onClick={() => {
                        addPlayerMutation.mutate({
                          teamId: selectedTeamData.id,
                          data: {
                            name: newPlayer.name.trim(),
                            email: newPlayer.email.trim(),
                            position: newPlayer.position,
                            jerseyNumber: Number(newPlayer.jerseyNumber) || 10,
                          }
                        });
                      }}
                      className="font-bold flex items-center gap-1.5 text-xs"
                    >
                      <Send size={13} /> Send Email Invite
                    </Button>
                  </div>
                </div>
              )}

              {/* Squad Players Table */}
              <div className="bg-surface/50 rounded-xl border border-border/60 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-background/80 text-text-secondary uppercase text-[10px] tracking-wider border-b border-border/60">
                    <tr>
                      <th className="py-2.5 px-3">Player</th>
                      <th className="py-2.5 px-3">Position</th>
                      <th className="py-2.5 px-3">Email / Contact</th>
                      <th className="py-2.5 px-3">Status</th>
                      {isCaptainOfSelectedTeam && <th className="py-2.5 px-3 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {selectedTeamData.players?.map((tp: any) => {
                      const isCaptainPlayer = tp.playerId === selectedTeamData.captainId;
                      const hasRegisteredAccount = !!tp.playerId;
                      const displayName = tp.player?.name || tp.playerName || 'Squad Player';
                      const displayEmail = tp.player?.email || tp.playerEmail || '-';

                      return (
                        <tr key={tp.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-text-primary flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-surface border border-border/80 flex items-center justify-center text-xs font-bold text-accent">
                              {displayName.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <span>{displayName}</span>
                              {isCaptainPlayer && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-accent/20 text-accent text-[9px] font-black">
                                  CAPTAIN
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded bg-background text-text-primary font-bold text-[11px] border border-border/60">
                              {getPositionBadge(tp.position)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-text-secondary font-mono text-[11px]">
                            {displayEmail}
                          </td>
                          <td className="py-2.5 px-3">
                            {hasRegisteredAccount ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent">
                                <CheckCircle2 size={12} /> Active Member
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warning" title="Player invited via email. Once they register or log in, they will be automatically linked.">
                                <Clock size={12} /> Invited / Pending
                              </span>
                            )}
                          </td>
                          {isCaptainOfSelectedTeam && (
                            <td className="py-2.5 px-3 text-right">
                              {!isCaptainPlayer && (
                                <button
                                  onClick={() => removePlayerMutation.mutate({ teamId: selectedTeamData.id, playerId: tp.playerId || tp.id })}
                                  className="text-text-secondary hover:text-danger p-1 rounded transition-colors"
                                  title="Remove Player"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="ghost" onClick={() => setIsDetailsModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
