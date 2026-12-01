import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { 
  Plus, 
  Trophy, 
  Calendar, 
  MapPin, 
  Users, 
  Trash2, 
  Edit2, 
  ListOrdered, 
  CreditCard, 
  Clock, 
  Shield, 
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tournamentsApi, communitiesApi } from '../../services/api';
import { useUIStore } from '../../stores/uiStore';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { TournamentFormat, TournamentStatus } from '@squadup/types';

export default function TournamentsPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useUIStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [standingsModalOpen, setStandingsModalOpen] = useState(false);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    communityId: '',
    format: TournamentFormat.LEAGUE,
    startDate: '',
    endDate: '',
    registrationDeadline: '',
    maxTeams: 16,
    entryFee: 5000,
    prizePool: 50000,
    venue: '',
  });

  const { data: communitiesResponse } = useQuery({
    queryKey: ['communities'],
    queryFn: async () => {
      const res = await communitiesApi.getAll();
      return res.data;
    }
  });
  const communities = communitiesResponse || [];

  const { data: response, isLoading } = useQuery({
    queryKey: ['tournaments'],
    queryFn: async () => {
      const res = await tournamentsApi.getAll();
      return res.data;
    }
  });
  
  const tournaments = response || [];

  const { data: standingsResponse, isLoading: isLoadingStandings } = useQuery({
    queryKey: ['standings', selectedTournamentId],
    queryFn: async () => {
      if (!selectedTournamentId) return null;
      const res = await tournamentsApi.getStandings(selectedTournamentId);
      return res.data;
    },
    enabled: !!selectedTournamentId
  });

  const standings = standingsResponse || [];

  const addMutation = useMutation({
    mutationFn: (data: any) => {
      const payload: any = {
        ...data,
        maxTeams: parseInt(data.maxTeams.toString()),
        entryFee: parseFloat(data.entryFee.toString()) || 0,
        prizePool: parseFloat(data.prizePool.toString()) || 0
      };
      if (!payload.communityId) delete payload.communityId;
      if (!payload.endDate) delete payload.endDate;
      if (!payload.venue) delete payload.venue;
      
      // Auto-calculate 2-day cutoff if deadline is omitted
      if (!payload.registrationDeadline && payload.startDate) {
        const start = new Date(payload.startDate);
        const cutoff = new Date(start.getTime() - 2 * 24 * 60 * 60 * 1000);
        payload.registrationDeadline = cutoff.toISOString().split('T')[0];
      }
      
      return editId ? tournamentsApi.update(editId, payload) : tournamentsApi.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      addToast({ type: 'success', title: editId ? 'Tournament updated' : 'Tournament created and published!' });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err: any) => {
      addToast({ type: 'error', title: err.response?.data?.message || 'Failed to save tournament' });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tournamentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      addToast({ type: 'success', title: 'Tournament deleted' });
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to delete tournament' });
    }
  });
  
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string, status: string }) => tournamentsApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      addToast({ type: 'success', title: 'Status updated' });
    }
  });

  const resetForm = () => {
    setFormData({
      name: '',
      communityId: '',
      format: TournamentFormat.LEAGUE,
      startDate: '',
      endDate: '',
      registrationDeadline: '',
      maxTeams: 16,
      entryFee: 5000,
      prizePool: 50000,
      venue: '',
    });
    setEditId(null);
  };

  const handleCopyLink = (tournamentId: string) => {
    const link = `${window.location.origin}/tournaments/${tournamentId}/register`;
    navigator.clipboard.writeText(link)
      .then(() => addToast({ type: 'success', title: 'Registration link copied!' }))
      .catch(() => addToast({ type: 'error', title: 'Failed to copy link' }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      addToast({ type: 'error', title: 'Tournament name is required' });
      return;
    }
    if (!formData.startDate) {
      addToast({ type: 'error', title: 'Start date is required' });
      return;
    }
    addMutation.mutate(formData);
  };

  const handleEdit = (t: any) => {
    setFormData({
      name: t.name,
      communityId: t.communityId || '',
      format: t.format,
      startDate: t.startDate ? new Date(t.startDate).toISOString().split('T')[0] : '',
      endDate: t.endDate ? new Date(t.endDate).toISOString().split('T')[0] : '',
      registrationDeadline: t.registrationDeadline ? new Date(t.registrationDeadline).toISOString().split('T')[0] : '',
      maxTeams: t.maxTeams || 16,
      entryFee: t.entryFee || 0,
      prizePool: t.prizePool || 0,
      venue: t.venue || '',
    });
    setEditId(t.id);
    setIsModalOpen(true);
  };

  const isOrganizerOrAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Trophy className="text-accent" size={28} /> Official Tournaments
          </h1>
          <p className="text-text-secondary mt-1 text-xs sm:text-sm">
            Browse active leagues, knockout cups, entry fees, and register your team roster.
          </p>
        </div>
        {isOrganizerOrAdmin && (
          <div className="flex gap-3 w-full sm:w-auto">
            <Button 
              variant="accent" 
              className="w-full sm:w-auto flex items-center justify-center gap-2 font-bold shadow-[0_0_15px_rgba(0,255,102,0.2)]" 
              onClick={() => {
                resetForm();
                setIsModalOpen(true);
              }}
            >
              <Plus size={16} /> Create Tournament
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-text-secondary">Loading tournaments...</div>
      ) : tournaments.length === 0 ? (
        <Card className="p-8 text-center space-y-3 border-border bg-surface">
          <Trophy size={36} className="text-accent/60 mx-auto" />
          <h3 className="text-base font-bold text-text-primary">No Active Tournaments</h3>
          <p className="text-xs text-text-secondary max-w-sm mx-auto">
            There are currently no tournaments open for registration. Check back soon or create a new tournament as administrator.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {tournaments.map((tournament: any) => {
            const startDateObj = new Date(tournament.startDate);
            const cutoffDate = tournament.registrationDeadline 
              ? new Date(tournament.registrationDeadline) 
              : new Date(startDateObj.getTime() - 2 * 24 * 60 * 60 * 1000);
            
            const isRegistrationOpen = tournament.status === 'PUBLISHED' || tournament.status === 'REGISTRATION_OPEN';
            const isFull = (tournament.registeredTeams || 0) >= tournament.maxTeams;

            return (
              <Card key={tournament.id} className="p-5 sm:p-6 border-border bg-surface flex flex-col justify-between hover:border-accent/30 transition-all">
                <div className="space-y-4">
                  
                  {/* Top Bar: Name + Status / Admin Controls */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <div>
                      <h3 className="text-lg font-black text-text-primary flex items-center gap-2">
                        {tournament.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant={tournament.entryFee > 0 ? 'accent' : 'default'} className="text-xs font-bold">
                          {tournament.entryFee > 0 ? `Entry: PKR ${tournament.entryFee.toLocaleString()}` : 'Free Entry'}
                        </Badge>
                        {tournament.prizePool > 0 && (
                          <Badge variant="success" className="text-xs font-bold">
                            Prize: PKR {tournament.prizePool.toLocaleString()}
                          </Badge>
                        )}
                        <Badge variant="default" className="text-xs">
                          {tournament.format}
                        </Badge>
                      </div>
                    </div>

                    {isOrganizerOrAdmin ? (
                      <div className="flex items-center gap-2">
                        <Select 
                          value={tournament.status} 
                          onChange={(val) => updateStatusMutation.mutate({ id: tournament.id, status: val as string })}
                          options={[
                            { value: TournamentStatus.PUBLISHED, label: 'Published' },
                            { value: TournamentStatus.REGISTRATION_OPEN, label: 'Reg Open' },
                            { value: TournamentStatus.IN_PROGRESS, label: 'In Progress' },
                            { value: TournamentStatus.COMPLETED, label: 'Completed' },
                            { value: TournamentStatus.DRAFT, label: 'Draft' },
                          ]}
                        />
                        <button 
                          onClick={() => deleteMutation.mutate(tournament.id)} 
                          className="p-2 rounded-lg bg-background hover:bg-danger/20 text-text-secondary hover:text-danger transition-colors"
                          title="Delete tournament"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ) : (
                      <Badge variant={isRegistrationOpen ? 'success' : 'default'} className="font-bold">
                        {tournament.status}
                      </Badge>
                    )}
                  </div>

                  {/* Info Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs text-text-secondary pt-2 border-t border-border/40">
                    <div className="flex items-center gap-1.5">
                      <Calendar size={13} className="text-accent" />
                      <span>Kickoff: <strong className="text-text-primary">{startDateObj.toLocaleDateString()}</strong></span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users size={13} className="text-accent" />
                      <span>Teams: <strong className="text-text-primary">{tournament.registeredTeams || 0} / {tournament.maxTeams}</strong></span>
                    </div>
                    {tournament.venue && (
                      <div className="flex items-center gap-1.5 col-span-2">
                        <MapPin size={13} className="text-accent" />
                        <span className="truncate">{tournament.venue}</span>
                      </div>
                    )}
                  </div>

                  {/* Pay-Later & Cutoff Policy Notice */}
                  <div className="p-2.5 rounded-xl bg-background border border-border/70 text-[11px] text-text-secondary flex items-start gap-2">
                    <Clock size={13} className="text-accent shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-text-primary">Pay-Later Allowed:</strong> Register now and settle entry fee at least 2 days before kickoff (Cutoff: <strong className="text-accent">{cutoffDate.toLocaleDateString()}</strong>).
                    </span>
                  </div>

                </div>

                {/* Actions Footer */}
                <div className="mt-5 pt-4 border-t border-border flex justify-between items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        setSelectedTournamentId(tournament.id);
                        setStandingsModalOpen(true);
                      }} 
                      className="flex items-center gap-1.5 text-xs"
                    >
                      <ListOrdered size={14} /> Standings
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => handleCopyLink(tournament.id)}
                      className="text-xs text-text-secondary hover:text-text-primary"
                    >
                      Copy Link
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOrganizerOrAdmin && (
                      <Button variant="outline" size="sm" onClick={() => handleEdit(tournament)} className="text-xs">
                        <Edit2 size={13} className="mr-1" /> Edit
                      </Button>
                    )}
                    
                    {isRegistrationOpen && !isFull && (
                      <Button 
                        variant="accent" 
                        size="sm" 
                        onClick={() => navigate(`/tournaments/${tournament.id}/register`)}
                        className="font-bold flex items-center gap-1 shadow-xs text-xs"
                      >
                        Register Squad <ArrowRight size={13} />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Tournament Creation / Edit Modal */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editId ? "Edit Tournament" : "Create Tournament"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input 
            label="Tournament Name" 
            placeholder="e.g. Lahore Futsal Super Cup 2026"
            value={formData.name} 
            onChange={(e) => setFormData({...formData, name: e.target.value})} 
            required 
          />
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Format"
              value={formData.format}
              onChange={(val) => setFormData({...formData, format: val as TournamentFormat})}
              options={[
                { value: TournamentFormat.LEAGUE, label: 'League (Points Table)' },
                { value: TournamentFormat.KNOCKOUT, label: 'Single Knockout' },
                { value: TournamentFormat.GROUP_KNOCKOUT, label: 'Group Stage + Knockout' },
              ]}
            />
            
            <Select
              label="Associated Community (Optional)"
              value={formData.communityId}
              onChange={(val) => setFormData({...formData, communityId: val})}
              options={[
                { value: '', label: 'None (Standalone / All Players)' },
                ...communities.map((c: any) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input 
              label="Start Date" 
              type="date" 
              value={formData.startDate} 
              onChange={(e) => setFormData({...formData, startDate: e.target.value})} 
              required 
            />
            <Input 
              label="End Date (Optional)" 
              type="date" 
              value={formData.endDate} 
              onChange={(e) => setFormData({...formData, endDate: e.target.value})} 
            />
            <Input 
              label="Reg. Cutoff (Min 2 Days Prior)" 
              type="date" 
              value={formData.registrationDeadline} 
              onChange={(e) => setFormData({...formData, registrationDeadline: e.target.value})} 
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input 
              label="Max Teams" 
              type="number" 
              min={2}
              max={64}
              value={formData.maxTeams} 
              onChange={(e) => setFormData({...formData, maxTeams: e.target.value as any})} 
              required 
            />
            <div>
              <Input 
                label="Entry Fee (PKR)" 
                type="number" 
                min={0}
                value={formData.entryFee} 
                onChange={(e) => setFormData({...formData, entryFee: e.target.value as any})} 
                required 
              />
              <div className="flex gap-1.5 mt-1">
                {[0, 2500, 5000, 10000].map((fee) => (
                  <button
                    key={fee}
                    type="button"
                    onClick={() => setFormData({...formData, entryFee: fee})}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-background border border-border text-text-secondary hover:text-accent"
                  >
                    {fee === 0 ? 'Free' : `${fee / 1000}k`}
                  </button>
                ))}
              </div>
            </div>
            <Input 
              label="Prize Pool (PKR)" 
              type="number" 
              min={0}
              value={formData.prizePool} 
              onChange={(e) => setFormData({...formData, prizePool: e.target.value as any})} 
              required 
            />
          </div>

          <Input 
            label="Venue / Ground Name" 
            placeholder="e.g. Model Town Futsal Arena, Lahore"
            value={formData.venue} 
            onChange={(e) => setFormData({...formData, venue: e.target.value})} 
          />

          <div className="p-3 rounded-xl bg-background border border-border/70 text-xs text-text-secondary flex items-start gap-2">
            <Shield size={16} className="text-accent shrink-0 mt-0.5" />
            <span>
              Registered teams will be allowed to choose <strong>Pay Later</strong> and must settle their fee at least 2 days prior to the start date. You will manually confirm registrations in your Admin Dashboard.
            </span>
          </div>

          <div className="flex gap-3 justify-end mt-6 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={addMutation.isPending}>
              {editId ? 'Save Changes' : 'Publish Tournament'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Standings Modal */}
      <Modal isOpen={standingsModalOpen} onClose={() => setStandingsModalOpen(false)} title="Tournament Standings">
        <div className="pt-2">
          {isLoadingStandings ? (
            <div className="text-center py-8 text-text-secondary">Loading standings...</div>
          ) : standings.length === 0 ? (
            <div className="text-center py-8 text-text-secondary">No confirmed teams registered yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-xs text-text-secondary">
                    <th className="pb-3 px-2 font-medium">Rank</th>
                    <th className="pb-3 px-2 font-medium">Team</th>
                    <th className="pb-3 px-2 font-medium text-center">P</th>
                    <th className="pb-3 px-2 font-medium text-center">W</th>
                    <th className="pb-3 px-2 font-medium text-center">D</th>
                    <th className="pb-3 px-2 font-medium text-center">L</th>
                    <th className="pb-3 px-2 font-medium text-center">GD</th>
                    <th className="pb-3 px-2 font-medium text-center">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((team: any, idx: number) => {
                    const isTop2 = idx < 2;
                    return (
                      <tr key={team.id} className={`border-b border-border hover:bg-[#21262D]/70 transition-colors ${isTop2 ? 'bg-accent/5' : ''}`}>
                        <td className="py-3 px-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{idx + 1}</span>
                            {isTop2 && <Badge variant="accent" className="text-[9px] px-1 py-0">Q</Badge>}
                          </div>
                        </td>
                        <td className="py-3 px-2 font-medium text-xs sm:text-sm">{team.team?.name}</td>
                        <td className="py-3 px-2 text-center text-xs text-text-secondary">{team.played}</td>
                        <td className="py-3 px-2 text-center text-xs text-text-secondary">{team.won}</td>
                        <td className="py-3 px-2 text-center text-xs text-text-secondary">{team.drawn}</td>
                        <td className="py-3 px-2 text-center text-xs text-text-secondary">{team.lost}</td>
                        <td className="py-3 px-2 text-center text-xs text-text-secondary">{team.goalDifference}</td>
                        <td className="py-3 px-2 text-center text-xs font-bold text-accent">{team.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
